// Code, not the model, decides everything in this file.
import { expiredOn, GAP } from "./readiness";
import { findQuote, headingAt, isSoft, obligationSentences, pageLimits, REJECT, similarity, tokens } from "./text";
import type { RequirementOutput } from "./ai/schemas";
import type { Conflict, Critic, Evidence, Gap, ReqType, Requirement } from "./types";

type NewReq = Omit<Requirement, "id" | "rfp_id" | "previous_text" | "reviewed_at" | "source">;

export function classify(s: string): ReqType {
  if (/\(\s*\d+\s*(points|%|marks)|weight(ed|ing)?\b.*\d/i.test(s)) return "Scored";
  if (/\bpages?\b|font|single pdf|\bA4\b|in english|পৃষ্ঠা/i.test(s)) return "Format";
  // "valid on the submission deadline" describes a certificate, so holding rules are checked before submission words.
  if (/\b(hold|own|employ|certificate|licen[cs]e|insurance|permit)\b|লাইসেন্স|সনদ/i.test(s)) return "Mandatory";
  if (/upload|no later than|portal|signed|sealed|copies|be received|শেষ সময়|শেষ সময়/i.test(s)) return "Submission";
  return "Mandatory";
}
export function rulesRequirements(text: string): RequirementOutput {
  const obs = obligationSentences(text).filter((s) => !isSoft(s.text));
  return {
    is_rfp: obs.length >= 2, title: null, buyer: null,
    requirements: obs.slice(0, 60).map((s, i) => ({ ref: `R${i + 1}`, type: classify(s.text), disqualifier: REJECT.test(s.text), weight: Number(s.text.match(/(\d+)\s*points/i)?.[1]) || null, text: s.text.slice(0, 600), source_quote: s.text.slice(0, 1200), location: headingAt(text, s.start), confidence: 0.6, conflicts_with: [] })),
  };
}
export function guardRequirements(text: string, out: RequirementOutput): { rows: NewReq[]; conflicts: Conflict[]; missed: string[] } {
  const placed = out.requirements.map((r) => ({ r, span: findQuote(text, r.source_quote) }));
  placed.sort((a, b) => (a.span?.start ?? 1e9) - (b.span?.start ?? 1e9));
  const rename = new Map(placed.map((p, i) => [p.r.ref, `R${i + 1}`]));
  const rows: NewReq[] = placed.map(({ r, span }, i) => {
    let { disqualifier, confidence } = r;
    if (span) {
      const near = text.slice(span.start, span.end + 240);
      if (REJECT.test(text.slice(span.start, span.end))) disqualifier = true;
      else if (disqualifier && !REJECT.test(near)) { disqualifier = false; confidence = Math.min(confidence, 0.65); }
    } else confidence = Math.min(confidence, 0.4);
    return { ref: `R${i + 1}`, position: i, type: r.type, disqualifier, weight: r.weight, text: r.text, source_quote: r.source_quote, location: (span && headingAt(text, span.start)) ?? r.location, confidence, verified: !!span, conflicts_with: r.conflicts_with.map((c) => rename.get(c)).filter((c): c is string => !!c && c !== `R${i + 1}`) };
  });
  // Two rules can only contradict each other when they are the same kind of rule.
  for (const r of rows) r.conflicts_with = r.conflicts_with.filter((c) => rows.find((x) => x.ref === c)?.type === r.type);
  const conflicts: Conflict[] = [];
  const pages = pageLimits(text).filter((p) => /exceed|maximum|limit|no more than/i.test(p.quote));
  if (new Set(pages.map((p) => p.pages)).size > 1) {
    const hit = rows.filter((r) => pages.some((p) => similarity(p.quote, r.source_quote) > 0.8));
    hit.forEach((r) => { r.conflicts_with = [...new Set([...r.conflicts_with, ...hit.filter((h) => h !== r).map((h) => h.ref)])]; });
    const list = pages.map((p) => `${p.pages} pages (${p.location ?? "body"})`).join(" and ");
    conflicts.push({ summary: `Page limits disagree: ${list}. Plan for the stricter limit until the buyer answers.`, items: pages.map((p) => ({ location: p.location, quote: p.quote })), question: `The document gives two page limits for the proposal: ${list}. Which limit applies?` });
  }
  const seen = new Set<string>();
  for (const r of rows) for (const c of r.conflicts_with) {
    const o = rows.find((x) => x.ref === c)!;
    const key = [r.ref, c].sort().join();
    if (seen.has(key) || conflicts.some((k) => k.items.some((i) => similarity(i.quote, r.source_quote) > 0.8) && k.items.some((i) => similarity(i.quote, o.source_quote) > 0.8))) continue;
    seen.add(key);
    conflicts.push({ summary: `${r.ref} and ${c} may contradict each other.`, items: [r, o].map((x) => ({ location: x.location, quote: x.source_quote })), question: `${r.location ?? "One section"} and ${o.location ?? "another section"} appear to differ. Which one applies?` });
  }
  const spans = placed.flatMap((p) => (p.span ? [p.span] : []));
  const missed = obligationSentences(text).filter((s) => !isSoft(s.text) && !spans.some((p) => p.start < s.end && s.start < p.end)).map((s) => s.text.slice(0, 400)).slice(0, 20);
  return { rows, conflicts, missed };
}

export function matchEvidence(req: string, evidence: Evidence[], n = 3) {
  return evidence.map((e) => {
    const want = tokens(req), title = tokens(e.title), all = tokens(`${e.title} ${e.kind} ${e.body}`);
    let s = 0;
    for (const t of want) s += title.has(t) ? 2 : all.has(t) ? 1 : 0;
    return { e, score: s / Math.sqrt(want.size + 4) };
  }).filter((x) => x.score > 0.45).sort((a, b) => b.score - a.score).slice(0, n);
}
const LEGAL = tokens("failure result results rejection rejected valid hold attach deadline evaluation further without copy copies current legally last give given show demonstrate");
/** Share of the distinctive words of a requirement that an item covers. One shared word, such as "licence", is not proof. */
function covers(req: string, e: Evidence) {
  const want = [...tokens(req.replace(/^[A-Z]?\.?[\d.]+\s/, ""))].filter((t) => !LEGAL.has(t)), all = tokens(`${e.title} ${e.kind} ${e.body}`);
  return want.length ? want.filter((t) => all.has(t)).length / want.length : 0;
}
/** The best matching proof, when that proof will have expired by the deadline and nothing newer replaces it. */
export function expiringProof(quote: string, evidence: Evidence[], deadline: string | null): Evidence | null {
  const top = matchEvidence(quote, evidence, 1)[0]?.e;
  if (!top || covers(quote, top) < 0.6 || !expiredOn(top, deadline)) return null;
  const newer = evidence.some((e) => e.id !== top.id && !expiredOn(e, deadline) && similarity(e.title, top.title) >= 0.5);
  return newer ? null : top;
}

const NUM: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 };
export type DraftIn = { draft: string; evidence_ids: string[]; gaps: Gap[] };
const clean = (s: string) => s.replace(/[[\]]/g, "").replace(/[,.\s]+$/, "").slice(0, 200);
export function guardAnswer(req: Pick<Requirement, "type" | "source_quote">, a: DraftIn, evidence: Evidence[], deadline: string | null): DraftIn {
  const ids = [...new Set(a.evidence_ids)].filter((id) => evidence.some((e) => e.code === id));
  let draft = a.draft.trim();
  const gaps: Gap[] = a.gaps.map((g) => ({ need: clean(g.need), owner_role: clean(g.owner_role) || "Management" }));
  const add = (need: string, owner_role: string) => { gaps.push({ need: clean(need), owner_role }); draft = `${draft} [GAP: ${clean(need)}, from ${owner_role}]`.trim(); };
  if (!GAP.test(draft)) gaps.splice(0).forEach((g) => add(g.need, g.owner_role));
  const day = deadline?.slice(0, 10);
  const stale = evidence.filter((e) => ids.includes(e.code) && expiredOn(e, deadline));
  const best = req.type === "Mandatory" ? expiringProof(req.source_quote, evidence, deadline) : null;
  if (best && !ids.includes(best.code) && !ids.length) { ids.push(best.code); stale.push(best); }
  for (const e of stale) if (!GAP.test(draft)) add(`renewed ${e.title} that is valid on ${day}; the one on file expires on ${e.expires_on}`, "Compliance");
  const m = req.source_quote.match(/\bat least (one|two|three|four|five|six|\d)\b[^.]*\bprojects?\b/i);
  if (m) {
    const want = NUM[m[1].toLowerCase()] ?? Number(m[1]);
    const have = evidence.filter((e) => ids.includes(e.code) && e.kind === "Past project").length;
    if (have < want && !GAP.test(draft)) add(`${want - have} more comparable project${want - have > 1 ? "s" : ""} with client and year`, "Engineering");
  }
  if (req.type === "Mandatory" && !ids.length && !GAP.test(draft)) add("proof for this requirement", "Compliance");
  if (GAP.test(draft) && !gaps.length) for (const g of draft.matchAll(/\[GAP:?\s*([^\]]*?)(?:,\s*from\s+([^\],]+))?\]/g)) gaps.push({ need: clean(g[1]) || "Missing proof", owner_role: clean(g[2] ?? "") || "Management" });
  return { draft, evidence_ids: ids, gaps };
}

const FIG = /\d+(?:[.,]\d+)*/g;
/** Rule critic: runs on every draft, every repair and every human edit. */
export function ruleCritic(o: { draft: string; evidence_ids: string[]; quote: string; evidence: Evidence[]; buyer: string | null; otherBuyers: string[]; context?: string }): Pick<Critic, "pass" | "reason" | "offending_phrase"> {
  const said = o.draft.replace(new RegExp(GAP.source, "g"), " ");
  const cited = o.evidence.filter((e) => o.evidence_ids.includes(e.code));
  const proof = cited.map((e) => `${e.title} ${e.body} ${e.issuer ?? ""} ${e.expires_on ?? ""}`).join(" ");
  const wrong = o.otherBuyers.find((b) => b && b !== o.buyer && b.length > 4 && said.toLowerCase().includes(b.toLowerCase()));
  if (wrong) return { pass: false, reason: "Names a different client as the reader. This looks copied from an older proposal.", offending_phrase: wrong };
  const client = o.evidence.flatMap((e) => e.clients).find((c) => said.includes(c) && !proof.includes(c));
  if (client) return { pass: false, reason: "Names a past client that the cited evidence does not mention.", offending_phrase: client };
  const ctx = `${proof} ${o.quote} ${o.context ?? ""}`;
  const cert = said.match(/\b(ISO(?:\/IEC)?\s?\d{4,5}|SOC ?2|CMMI|PCI ?DSS)/i)?.[0];
  if (cert && !ctx.toLowerCase().includes(cert.toLowerCase())) return { pass: false, reason: "Claims a certificate that the cited evidence does not prove.", offending_phrase: cert };
  const known = new Set((ctx.match(FIG) ?? []).flatMap((f) => [f, String(Number(f))]));
  const fig = (said.match(FIG) ?? []).find((f) => !known.has(f) && !known.has(String(Number(f))));
  if (fig) return { pass: false, reason: "States a figure that is not in the cited evidence or the requirement.", offending_phrase: fig };
  return { pass: true, reason: "No unsupported client, certificate or figure found.", offending_phrase: null };
}
export function rulesDraft(req: Pick<Requirement, "type" | "source_quote">, evidence: Evidence[]): DraftIn {
  if (req.type === "Format" || req.type === "Submission") return { draft: "We will follow this instruction, and a named person will check it before submission.", evidence_ids: [], gaps: [] };
  const m = matchEvidence(req.source_quote, evidence).filter((x) => covers(req.source_quote, x.e) >= 0.6);
  if (!m.length) return { draft: "", evidence_ids: [], gaps: [{ need: "proof for this requirement", owner_role: "Compliance" }] };
  const use = /projects/i.test(req.source_quote) && m.some((x) => x.e.kind === "Past project") ? evidence.filter((e) => e.kind === "Past project") : m.slice(0, 1).map((x) => x.e);
  return { draft: use.map((e) => e.body).join(" "), evidence_ids: use.map((e) => e.code), gaps: [] };
}
