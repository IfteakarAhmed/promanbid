import { z } from "zod";
import { audit, body, check, handle, HttpError, need } from "@/lib/server";
import { criticContext, loadCase, short } from "@/lib/pipeline";
import { addEvidence, evidenceSchema } from "@/lib/evidence";
import { ruleCritic } from "@/lib/guards";
import { expiredOn, GAP } from "@/lib/readiness";
import type { Answer } from "@/lib/types";

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("approve") }),
  z.object({ action: z.literal("edit"), draft: z.string().trim().min(3).max(4000) }),
  z.object({ action: z.literal("reject"), note: z.string().trim().max(500).optional() }),
  z.object({ action: z.literal("assign"), owner: z.string().trim().max(120) }),
  z.object({ action: z.literal("comment"), body: z.string().trim().min(1).max(1000) }),
  z.object({ action: z.literal("check"), draft: z.string().trim().min(3).max(4000) }),
  z.object({ action: z.literal("proof"), proof: evidenceSchema }),
]);
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(req, async (a) => {
    need(a, "user");
    const { id } = await params;
    if (!z.uuid().safeParse(id).success) throw new HttpError(404, "Not found.");
    const b = await body(req, schema);
    const found = check(await a.db.from("answers").select("rfp_id").eq("id", id).maybeSingle());
    const c = await loadCase(a, found.rfp_id); // refuses another visitor's or workspace's case
    const x = c.answers.find((y) => y.id === id)!;
    const r = c.requirements.find((y) => y.id === x.requirement_id)!;
    const where = `case ${short(c.rfp.id)} ${r.ref}`;
    const save = async (row: Partial<Answer>) => check(await a.db.from("answers").update({ ...row, updated_at: new Date().toISOString() }).eq("id", id).select("id"));
    const record = async (decision: string, note?: string) => check(await a.db.from("approvals").insert({ workspace_id: a.workspace, rfp_id: c.rfp.id, answer_id: id, decision, actor: a.name, note }).select("id"));
    const version = async (reason: string) => check(await a.db.from("answer_versions").insert({ workspace_id: a.workspace, answer_id: id, author: a.name, reason, body: x.draft }).select("id"));
    const test = (draft: string) => ruleCritic({ ...criticContext(c), draft, evidence_ids: x.evidence_ids, quote: r.source_quote });

    if (b.action === "check") return { critic: test(b.draft) };
    if (["approve", "edit", "reject"].includes(b.action) && c.rfp.status !== "ready") throw new HttpError(409, "Wait for the critic to finish.");
    if (b.action === "approve" || b.action === "edit") {
      const draft = b.action === "edit" ? b.draft : x.draft;
      if (GAP.test(draft)) throw new HttpError(409, "This answer still has a gap. Add the proof or rewrite the sentence before you approve it.");
      const stale = c.evidence.find((e) => x.evidence_ids.includes(e.code) && expiredOn(e, c.rfp.deadline_utc));
      if (stale) throw new HttpError(409, `${stale.title} expires before the deadline. Add the renewed proof first.`);
      const verdict = test(draft);
      const changed = draft !== x.draft;
      if (changed) await version("Before human edit");
      await save({ draft, gaps: [], status: "approved", edited: x.edited || changed, approved_by: a.name, approved_at: new Date().toISOString(), critic: { ...verdict, repaired: false, checked_by: changed ? "Rule check of your edit" : x.critic?.checked_by ?? "Rule check", ...(x.critic?.repaired && !changed ? { ...x.critic } : {}) } });
      await record(changed ? "edit" : "approve", verdict.pass ? undefined : `Approved with a warning: ${verdict.reason}`);
      if (changed) {
        check(await a.db.from("memories").insert({ workspace_id: a.workspace, visitor_id: a.visitor, requirement_text: r.source_quote, answer: draft, evidence_ids: x.evidence_ids, source_title: c.rfp.title, source_buyer: c.rfp.buyer, before_text: x.draft, prompt_version: x.prompt_version }).select("id"));
        await audit(a, "memory.saved", where);
      }
      await audit(a, changed ? "answer.edited_and_approved" : "answer.approved", verdict.pass ? where : `${where} (critic warning kept)`);
    } else if (b.action === "reject") {
      await save({ status: "rejected", approved_at: null, approved_by: null });
      await record("reject", b.note);
      await audit(a, "answer.rejected", where);
    } else if (b.action === "assign") {
      if (b.owner && !c.team.some((t) => t.name === b.owner) && b.owner !== a.name) throw new HttpError(400, "Choose a person from the team list.");
      await save({ owner: b.owner || null });
      await audit(a, "answer.assigned", `${where} to ${b.owner || "nobody"}`);
    } else if (b.action === "comment") {
      check(await a.db.from("comments").insert({ workspace_id: a.workspace, answer_id: id, author: a.name, body: b.body }).select("id"));
      await audit(a, "answer.commented", where);
    } else if (b.action === "proof") {
      const e = await addEvidence(a, b.proof, c.evidence, c.rfp.deadline_utc);
      const line = `We attach ${e.title}${e.issuer ? `, issued by ${e.issuer}` : ""}${e.expires_on ? `, valid to ${e.expires_on}` : ""}.`;
      let used = false;
      const draft = x.draft.replace(new RegExp(GAP.source, "g"), () => { if (used) return ""; used = true; return line; }).replace(/ {2,}/g, " ").trim();
      const keep = x.evidence_ids.filter((code) => { const old = c.evidence.find((y) => y.code === code); return old && !expiredOn(old, c.rfp.deadline_utc); });
      await version("Before new proof");
      await save({ draft: used ? draft : `${draft} ${line}`, gaps: [], evidence_ids: [...keep, e.code], status: "needs_review", approved_at: null, approved_by: null });
      const { error } = await a.db.from("tasks").update({ status: "done" }).eq("rfp_id", c.rfp.id).eq("requirement_id", r.id);
      if (error) throw new Error(error.message);
      await audit(a, "evidence.added", `${where}: ${e.code}`);
    }
    return loadCase(a, c.rfp.id);
  });
}
