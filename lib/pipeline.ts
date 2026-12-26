import "server-only";
import { callModel, type CallResult } from "./ai/callModel";
import { CRITIC_PROMPT } from "./ai/prompts/critic";
import { PROPOSAL_PROMPT } from "./ai/prompts/proposal";
import { REQUIREMENT_PROMPT } from "./ai/prompts/requirement";
import { criticOutput, proposalOutput, requirementOutput, type CriticOutput, type ProposalOutput, type RequirementOutput } from "./ai/schemas";
import { classify, guardAnswer, guardRequirements, matchEvidence, ruleCritic, rulesDraft, rulesRequirements } from "./guards";
import { LIMITS } from "./pricing";
import { expiredOn, GAP, readiness } from "./readiness";
import recordedJson from "./recorded.json";
import { audit, check, HttpError, type Actor } from "./server";
import { detectMeta, isSoft, obligationSentences, parseDate, REJECT, similarity, tokens } from "./text";
import type { Addendum, Answer, CaseData, Comment, Evidence, Gap, Memory, Mode, Requirement, Rfp, Task } from "./types";

const recorded = recordedJson as unknown as Record<string, Record<string, { output: unknown; provider: string; model: string; at: string }>>;
export const short = (id: string) => id.slice(0, 8);

export async function getRfp(a: Actor, id: string): Promise<Rfp> {
  if (!/^[0-9a-f-]{36}$/.test(id)) throw new HttpError(404, "Not found.");
  const rfp = check(await a.db.from("rfps").select("*").eq("id", id).maybeSingle()) as Rfp;
  if (rfp.workspace_id !== a.workspace || (a.demo && rfp.visitor_id !== a.visitor)) throw new HttpError(404, "Not found.");
  return rfp;
}
export async function getEvidence(a: Actor): Promise<Evidence[]> {
  return check(await a.db.from("evidence_items").select("*").eq("workspace_id", a.workspace).in("visitor_id", ["", a.visitor]).order("code")) as Evidence[];
}
export async function getMemories(a: Actor): Promise<Memory[]> {
  return check(await a.db.from("memories").select("*").eq("workspace_id", a.workspace).eq("visitor_id", a.visitor).order("created_at", { ascending: false }).limit(200)) as Memory[];
}
export async function loadCase(a: Actor, id: string): Promise<CaseData> {
  const rfp = await getRfp(a, id);
  const q = (t: string) => a.db.from(t).select("*").eq("workspace_id", a.workspace).eq("rfp_id", id);
  const [reqs, ans, tasks, adds, evidence, memories, ws] = await Promise.all([
    q("requirements").order("position"), q("answers"), q("tasks").order("due_at"), q("addenda").order("number"), getEvidence(a), getMemories(a), a.db.from("workspaces").select("team").eq("id", a.workspace).maybeSingle(),
  ]);
  const answers = check(ans) as Answer[], requirements = check(reqs) as Requirement[];
  const comments = answers.length ? (check(await a.db.from("comments").select("*").in("answer_id", answers.map((x) => x.id)).order("created_at")) as Comment[]) : [];
  return { rfp, requirements, answers, tasks: check(tasks) as Task[], addenda: check(adds) as Addendum[], evidence, memories, comments, team: check(ws).team, readiness: readiness(requirements, answers, evidence, rfp.deadline_utc), actor: { name: a.name, role: a.role, demo: a.demo } };
}

/** Only one request can move a case into a stage, so a double click never runs a model twice. */
async function claim(a: Actor, id: string, from: string, to: string) {
  const stale = new Date(Date.now() - 100_000).toISOString();
  const { data, error } = await a.db.from("rfps").update({ status: to, stage_started_at: new Date().toISOString() }).eq("id", id).or(`status.eq.${from},and(status.eq.${to},stage_started_at.lt.${stale})`).select("*").maybeSingle();
  if (error) throw new Error(error.message);
  return data as Rfp | null;
}
async function patch(a: Actor, id: string, row: Record<string, unknown>) {
  const { error } = await a.db.from("rfps").update({ ...row, updated_at: new Date().toISOString() }).eq("id", id);
  if (error) throw new Error(error.message);
}
async function insert(a: Actor, table: string, rows: Record<string, unknown>[]) {
  if (!rows.length) return;
  const { error } = await a.db.from(table).insert(rows.map((r) => ({ workspace_id: a.workspace, ...r })));
  if (error) throw new Error(`${table}: ${error.message}`);
}
function settle<T>(rfp: Rfp, stage: string, r: CallResult<T>, parse: (x: unknown) => T, rules: () => T): { data: T; mode: Mode } {
  const now = new Date().toISOString();
  if (r.ok) return { data: r.data, mode: { mode: r.mode, provider: r.provider, model: r.model, at: r.at, ms: r.ms } };
  const rec = rfp.sample_key ? recorded[rfp.sample_key]?.[stage] : undefined;
  if (rec) return { data: parse(rec.output), mode: { mode: "recorded", provider: rec.provider, model: rec.model, at: rec.at } };
  return { data: rules(), mode: { mode: "rules", at: now } };
}
async function stage(a: Actor, id: string, from: string, to: string, run: (rfp: Rfp) => Promise<Record<string, unknown>>) {
  await getRfp(a, id);
  const rfp = await claim(a, id, from, to);
  if (!rfp) return;
  try { await patch(a, id, await run(rfp)); }
  catch (e) { await patch(a, id, { status: from }); throw e; }
}

export async function analyse(a: Actor, id: string) {
  await stage(a, id, "new", "analysing", async (rfp) => {
    const r = await callModel<RequirementOutput>({ actor: a, rfpId: id, agent: "requirement", prompt: REQUIREMENT_PROMPT, input: `<document>\n${rfp.body}\n</document>`, schema: requirementOutput, budget: LIMITS.callsPerCase - rfp.calls_used });
    const { data, mode } = settle(rfp, "requirement", r, (x) => requirementOutput.parse(x), () => rulesRequirements(rfp.body));
    const base = { calls_used: rfp.calls_used + r.responses, modes: { ...rfp.modes, requirement: mode } };
    if (!data.is_rfp || !data.requirements.length) {
      await audit(a, "matrix.refused", `case ${short(id)}: not an RFP`);
      return { ...base, status: "not_rfp", notes: { ...rfp.notes, reason: "This text does not read like an RFP, tender or grant call, so no requirements were created." } };
    }
    const g = guardRequirements(rfp.body, data);
    await a.db.from("requirements").delete().eq("rfp_id", id);
    await insert(a, "requirements", g.rows.map((x) => ({ ...x, rfp_id: id })));
    await audit(a, "matrix.extracted", `case ${short(id)}: ${g.rows.length} requirements, ${g.rows.filter((x) => x.verified).length} quotes verified`);
    return { ...base, status: "analysed", buyer: rfp.buyer ?? data.buyer, notes: { ...rfp.notes, conflicts: g.conflicts, missed: g.missed } };
  });
}

const evidenceXml = (es: Evidence[], deadline: string | null) => es.map((e) => `<item code="${e.code}" kind="${e.kind}" expires="${e.expires_on ?? "none"}" valid_on_deadline="${expiredOn(e, deadline) ? "no" : "yes"}">${e.title}. ${e.body}</item>`).join("\n");
export async function draft(a: Actor, id: string) {
  await stage(a, id, "analysed", "drafting", async (rfp) => {
    const [reqRows, evidence, memories] = await Promise.all([a.db.from("requirements").select("*").eq("rfp_id", id).order("position"), getEvidence(a), getMemories(a)]);
    const reqs = check(reqRows) as Requirement[];
    const best = new Map<string, Memory>();
    for (const r of reqs) {
      const m = memories.map((x) => ({ x, s: similarity(r.source_quote, x.requirement_text) })).sort((p, q) => q.s - p.s)[0];
      if (m && m.s >= 0.55) best.set(r.ref, m.x);
    }
    const todo = reqs.filter((r) => !best.has(r.ref));
    const used = new Map<string, Evidence>();
    todo.forEach((r) => matchEvidence(r.source_quote, evidence, /projects/i.test(r.source_quote) ? 4 : 3).forEach(({ e }) => used.set(e.code, e)));
    const words = [...tokens(todo.map((r) => r.text).join(" "))].filter((w) => /^[a-z]{4,}$/.test(w)).slice(0, 40);
    const { data: kb } = words.length ? await a.db.rpc("match_kb", { p_query: words.join(" | "), p_limit: 4 }) : { data: [] };
    const guides = (kb ?? []) as { title: string; body: string }[];
    const style = [...new Set([...best.values()].map((m) => m.answer))].slice(0, 2);
    const input = [
      `<buyer>${rfp.buyer ?? "unknown"}</buyer>`, `<deadline>${rfp.deadline_utc?.slice(0, 10) ?? "unknown"}</deadline>`,
      `<requirements>\n${todo.map((r) => `<requirement ref="${r.ref}" type="${r.type}">${r.source_quote}</requirement>`).join("\n")}\n</requirements>`,
      `<evidence>\n${evidenceXml([...used.values()].sort((x, y) => x.code.localeCompare(y.code)), rfp.deadline_utc)}\n</evidence>`,
      `<approved_answers>\n${style.join("\n---\n")}\n</approved_answers>`, `<guidance>\n${guides.map((k) => `${k.title}: ${k.body}`).join("\n")}\n</guidance>`,
    ].join("\n");
    const r: CallResult<ProposalOutput> = todo.length
      ? await callModel<ProposalOutput>({ actor: a, rfpId: id, agent: "proposal", prompt: PROPOSAL_PROMPT, input, schema: proposalOutput, budget: LIMITS.callsPerCase - rfp.calls_used })
      : { ok: true, data: { answers: [] }, mode: "cached", provider: "none", model: "approved answers only", at: new Date().toISOString(), ms: 0, responses: 0 };
    const { data, mode } = settle(rfp, "proposal", r, (x) => proposalOutput.parse(x), () => ({ answers: todo.map((q) => ({ requirement_ref: q.ref, ...rulesDraft(q, evidence), status: "draft" })) }));
    const rows = reqs.map((q) => {
      const mem = best.get(q.ref);
      const got = mem ? { draft: mem.answer, evidence_ids: mem.evidence_ids, gaps: [] as Gap[] } : data.answers.find((x) => x.requirement_ref === q.ref) ?? { draft: "", evidence_ids: [], gaps: [{ need: "an answer; the draft skipped this requirement", owner_role: "Management" }] };
      const g = guardAnswer(q, got, evidence, rfp.deadline_utc);
      return { rfp_id: id, requirement_id: q.id, ...g, status: q.confidence < 0.7 || !q.verified ? "needs_review" : "draft", memory_id: mem?.id ?? null, from_memory: !!mem, prompt_version: mem ? "memory" : mode.mode === "rules" ? "rules" : PROPOSAL_PROMPT.version };
    });
    await a.db.from("answers").delete().eq("rfp_id", id);
    await insert(a, "answers", rows);
    await audit(a, "answers.drafted", `case ${short(id)}: ${rows.length} drafts, ${best.size} from approved answers`);
    return { status: "drafted", calls_used: rfp.calls_used + r.responses, modes: { ...rfp.modes, proposal: mode }, notes: { ...rfp.notes, kb: guides.map((k) => k.title), memories: best.size } };
  });
}

const LEAD: Record<string, number> = { compliance: 14, finance: 10, hr: 7, engineering: 7, management: 5 };
export function planTask(gap: Gap, team: { name: string; role: string }[], deadline: string | null) {
  const role = gap.owner_role.toLowerCase();
  const who = team.find((t) => role.includes(t.role.toLowerCase())) ?? team.find((t) => t.role === "Proposal lead");
  const days = Object.entries(LEAD).find(([k]) => role.includes(k))?.[1] ?? 5;
  const due = deadline ? Math.max(Date.parse(deadline) - days * 864e5, Date.now() + 864e5) : null;
  return { title: gap.need, owner: who ? `${who.name} (${who.role})` : gap.owner_role, due_at: due ? new Date(due).toISOString() : null };
}
export async function syncTasks(a: Actor, id: string) {
  const c = await loadCase(a, id);
  const rows = c.answers.filter((x) => GAP.test(x.draft) && !c.tasks.some((t) => t.requirement_id === x.requirement_id && t.status === "open"))
    .flatMap((x) => (x.gaps.length ? x.gaps : [{ need: "Missing proof", owner_role: "Management" }]).slice(0, 3).map((g) => ({ rfp_id: id, requirement_id: x.requirement_id, ...planTask(g, c.team, c.rfp.deadline_utc) })));
  await insert(a, "tasks", rows);
  if (rows.length) await audit(a, "tasks.created", `case ${short(id)}: ${rows.length} from gaps`);
}

export function criticContext(c: Pick<CaseData, "rfp" | "evidence" | "memories">) {
  return { evidence: c.evidence, buyer: c.rfp.buyer, otherBuyers: c.memories.map((m) => m.source_buyer ?? "").filter(Boolean), context: `${c.rfp.title} ${c.rfp.deadline_local ?? ""} ${c.rfp.deadline_utc ?? ""} ${(c.rfp.deadline_local ?? "").replace(/-0?/g, " ")}` };
}
export async function critique(a: Actor, id: string) {
  await stage(a, id, "drafted", "checking", async (rfp) => {
    const c = await loadCase(a, id);
    const ctx = criticContext(c);
    const req = (x: Answer) => c.requirements.find((r) => r.id === x.requirement_id)!;
    const show = (x: Answer) => `<answer ref="${req(x).ref}">\n<requirement type="${req(x).type}">${req(x).source_quote}</requirement>\n<cites>${x.evidence_ids.join(", ") || "nothing"}</cites>\n<text>${x.draft}</text>\n</answer>`;
    const cited = c.evidence.filter((e) => c.answers.some((x) => x.evidence_ids.includes(e.code)));
    const ordered = [...c.answers].sort((x, y) => req(x).position - req(y).position);
    const head = `<buyer>${rfp.buyer ?? "unknown"}</buyer>\n<deadline>${rfp.deadline_utc?.slice(0, 10) ?? "unknown"}</deadline>\n<evidence>\n${evidenceXml(cited, rfp.deadline_utc)}\n</evidence>`;
    const r = await callModel<CriticOutput>({ actor: a, rfpId: id, agent: "critic", prompt: CRITIC_PROMPT, input: `${head}\n<answers>\n${ordered.map(show).join("\n")}\n</answers>`, schema: criticOutput, budget: LIMITS.callsPerCase - rfp.calls_used });
    let calls = rfp.calls_used + r.responses;
    const { data, mode } = settle<CriticOutput>(rfp, "critic", r, (x) => criticOutput.parse(x), () => ({ results: [] }));
    const by = mode.mode === "rules" ? "Rule check only" : "Critic agent and rule check";
    const verdicts = ordered.map((x) => {
      const rule = ruleCritic({ ...ctx, draft: x.draft, evidence_ids: x.evidence_ids, quote: req(x).source_quote });
      const ai = data.results.find((v) => v.requirement_ref === req(x).ref);
      const v = !rule.pass ? rule : ai ? { pass: ai.pass, reason: ai.reason, offending_phrase: ai.offending_phrase } : rule;
      return { x, v };
    });
    const failed = verdicts.filter((f) => !f.v.pass && !f.x.from_memory);
    const modes: Record<string, Mode> = { ...rfp.modes, critic: mode };
    let fixes: ProposalOutput["answers"] = [];
    if (failed.length && mode.mode !== "rules" && calls < LIMITS.callsPerCase) {
      const rep = await callModel<ProposalOutput>({ actor: a, rfpId: id, agent: "repair", prompt: PROPOSAL_PROMPT, input: `${head}\nA reviewer failed these answers. Rewrite only these. Remove the offending claim or replace it with a GAP.\n${failed.map((f) => `${show(f.x)}\n<review ref="${req(f.x).ref}">${f.v.reason} Offending words: ${f.v.offending_phrase ?? "not given"}</review>`).join("\n")}`, schema: proposalOutput, budget: LIMITS.callsPerCase - calls });
      calls += rep.responses;
      const fixed = settle<ProposalOutput>(rfp, "repair", rep, (x) => proposalOutput.parse(x), () => ({ answers: [] }));
      fixes = fixed.data.answers;
      modes.repair = fixed.mode;
    }
    let left = 0;
    await Promise.all(verdicts.map(async ({ x, v }) => {
      const fix = v.pass || x.from_memory ? undefined : fixes.find((f) => f.requirement_ref === req(x).ref);
      let row: Record<string, unknown>;
      if (fix) {
        const g = guardAnswer(req(x), fix, c.evidence, rfp.deadline_utc);
        const again = ruleCritic({ ...ctx, ...g, quote: req(x).source_quote });
        if (!again.pass) left++;
        row = { ...g, status: again.pass && x.status !== "needs_review" ? "draft" : "needs_review", critic: { ...v, pass: again.pass, before: x.draft, repaired: true, checked_by: by } };
        await insert(a, "answer_versions", [{ answer_id: x.id, author: "Proposal agent", reason: "Before critic repair", body: x.draft }]);
      } else {
        if (!v.pass) left++;
        row = { critic: { ...v, repaired: false, checked_by: by }, ...(v.pass ? {} : { status: "needs_review" }) };
      }
      const { error } = await a.db.from("answers").update({ ...row, updated_at: new Date().toISOString() }).eq("id", x.id);
      if (error) throw new Error(error.message);
    }));
    await syncTasks(a, id);
    await audit(a, "critic.finished", `case ${short(id)}: ${failed.length} failed, ${fixes.length} repaired, ${left} for a person`);
    const stop = left === 0 ? "The critic found nothing further to correct." : calls >= LIMITS.callsPerCase ? `Call budget reached. ${left} answer(s) need your review.` : fixes.length ? `One repair was used. ${left} answer(s) still need your review.` : `${left} answer(s) need your review.`;
    return { status: "ready", calls_used: calls, modes, notes: { ...rfp.notes, stop_reason: stop } };
  });
}

const STAGE_OK = ["analysed", "drafted", "ready"];
export async function applyAddendum(a: Actor, id: string, text: string) {
  const c = await loadCase(a, id);
  if (!STAGE_OK.includes(c.rfp.status)) throw new HttpError(409, "Wait until the matrix is ready, then add the addendum.");
  if (c.addenda.some((x) => x.body === text)) return;
  const number = c.addenda.length + 1, label = `Addendum ${number}`;
  const changes: Addendum["changes"] = [];
  const meta = detectMeta(text);
  const moved = meta.deadline_utc && meta.deadline_utc !== c.rfp.deadline_utc;
  const deadline = moved ? meta.deadline_utc : c.rfp.deadline_utc;
  if (moved) changes.push({ kind: "deadline", ref: "Deadline", before: c.rfp.deadline_local, after: meta.deadline_local! });
  const touched = new Set<string>();
  const added: Record<string, unknown>[] = [];
  for (const s of obligationSentences(text).filter((x) => !isSoft(x.text))) {
    const quote = s.text.replace(/^\d+[.)]\s+/, "");
    const hit = c.requirements.map((r) => ({ r, s: similarity(quote, r.source_quote) })).sort((x, y) => y.s - x.s)[0];
    if (hit && hit.s >= 0.5) {
      if (hit.r.source_quote === quote) continue;
      touched.add(hit.r.id);
      changes.push({ kind: "changed", ref: hit.r.ref, before: hit.r.source_quote, after: quote });
      hit.r.previous_text = hit.r.source_quote; hit.r.source_quote = quote;
      check(await a.db.from("requirements").update({ previous_text: hit.r.previous_text, text: quote, source_quote: quote, source: label, location: label, disqualifier: hit.r.disqualifier || REJECT.test(quote), reviewed_at: null }).eq("id", hit.r.id).select("id"));
    } else if (!/^section .* is (replaced|deleted)/i.test(quote)) {
      const ref = `R${c.requirements.length + added.length + 1}`;
      added.push({ rfp_id: id, ref, position: c.requirements.length + added.length, type: classify(quote), disqualifier: REJECT.test(quote), text: quote, source_quote: quote, location: label, source: label, confidence: 0.6, verified: true });
      changes.push({ kind: "added", ref, before: null, after: quote });
    }
  }
  await insert(a, "requirements", added);
  if (added.length && c.answers.length) {
    const news = check(await a.db.from("requirements").select("*").eq("rfp_id", id).in("ref", added.map((x) => x.ref as string))) as Requirement[];
    await insert(a, "answers", news.map((r) => ({ rfp_id: id, requirement_id: r.id, status: "needs_review", prompt_version: "rules", ...guardAnswer(r, rulesDraft(r, c.evidence), c.evidence, deadline) })));
  }
  for (const x of c.answers) {
    const r = c.requirements.find((q) => q.id === x.requirement_id)!;
    const g = guardAnswer(r, x, c.evidence, deadline);
    if (touched.has(r.id) || g.draft !== x.draft) {
      check(await a.db.from("answers").update({ ...g, status: "needs_review", approved_at: null, approved_by: null }).eq("id", x.id).select("id"));
      if (g.draft !== x.draft && !touched.has(r.id)) changes.push({ kind: "evidence", ref: r.ref, before: null, after: "Proof that was valid for the old deadline expires before the new one." });
    }
  }
  await insert(a, "addenda", [{ rfp_id: id, number, body: text, changes }]);
  await patch(a, id, { matrix_reviewed_at: touched.size || added.length ? null : c.rfp.matrix_reviewed_at, decision: null, decision_reason: null, ...(moved ? { deadline_utc: meta.deadline_utc, deadline_local: meta.deadline_local, time_zone: meta.zone_assumed ? c.rfp.time_zone : meta.time_zone, original_deadline_utc: c.rfp.original_deadline_utc ?? c.rfp.deadline_utc } : {}) });
  await audit(a, "addendum.applied", `case ${short(id)}: ${changes.length} changes`);
  if (c.answers.length) await syncTasks(a, id);
}
export { parseDate };
