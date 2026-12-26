import { z } from "zod";
import { audit, body, check, handle, HttpError, need } from "@/lib/server";
import { analyse, applyAddendum, critique, draft, getRfp, loadCase, short } from "@/lib/pipeline";
import { SAMPLE_ADDENDUM } from "@/lib/samples";
import { MAX_CHARS, redact } from "@/lib/text";

export const maxDuration = 120;
export async function POST(req: Request, { params }: { params: Promise<{ id: string; stage: string }> }) {
  return handle(req, async (a) => {
    need(a, "user");
    const { id, stage } = await params;
    const rfp = await getRfp(a, id);
    const now = new Date().toISOString();
    if (stage === "analyse") await analyse(a, id);
    else if (stage === "draft") await draft(a, id);
    else if (stage === "critique") await critique(a, id);
    else if (stage === "addendum") {
      const b = await body(req, z.object({ text: z.string().max(MAX_CHARS).optional(), sample: z.boolean().optional() }));
      if (b.sample && rfp.sample_key !== "sample") throw new HttpError(400, "The sample addendum belongs to the sample RFP.");
      const text = redact(b.sample ? SAMPLE_ADDENDUM : (b.text ?? "").trim()).text;
      if (text.length < 20) throw new HttpError(400, "Paste the text of the addendum.");
      await applyAddendum(a, id, text);
    } else if (stage === "decision") {
      const b = await body(req, z.object({ decision: z.enum(["go", "no_go"]), reason: z.string().trim().min(3).max(500) }));
      check(await a.db.from("rfps").update({ decision: b.decision, decision_reason: b.reason, decided_by: a.name, decided_at: now }).eq("id", id).select("id"));
      check(await a.db.from("approvals").insert({ workspace_id: a.workspace, rfp_id: id, decision: b.decision, actor: a.name, note: b.reason }).select("id"));
      await audit(a, `decision.${b.decision}`, `case ${short(id)}`);
    } else if (stage === "baseline") {
      const b = await body(req, z.object({ minutes: z.number().int().min(1).max(10000) }));
      check(await a.db.from("rfps").update({ baseline_minutes: b.minutes }).eq("id", id).select("id"));
      await audit(a, "baseline.set", `case ${short(id)}: ${b.minutes} minutes`);
    } else if (stage === "review") {
      const b = await body(req, z.object({ requirement_id: z.uuid().optional(), verified_rows: z.boolean().optional() }));
      let q = a.db.from("requirements").update({ reviewed_at: now }).eq("rfp_id", id).is("reviewed_at", null);
      if (b.requirement_id) q = q.eq("id", b.requirement_id);
      else if (b.verified_rows) q = q.eq("verified", true).gte("confidence", 0.7);
      else throw new HttpError(400, "Choose a row to review.");
      const done = check(await q.select("id"));
      const { count } = await a.db.from("requirements").select("id", { count: "exact", head: true }).eq("rfp_id", id).is("reviewed_at", null);
      if (count === 0 && !rfp.matrix_reviewed_at) check(await a.db.from("rfps").update({ matrix_reviewed_at: now }).eq("id", id).select("id"));
      if (done.length) await audit(a, "matrix.reviewed", `case ${short(id)}: ${done.length} rows`);
    } else throw new HttpError(404, "Not found.");
    return loadCase(a, id);
  });
}
