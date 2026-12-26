import { z } from "zod";
import { audit, body, check, handle, HttpError, need } from "@/lib/server";
import { addEvidence, evidenceSchema } from "@/lib/evidence";
import { getEvidence } from "@/lib/pipeline";

export async function GET(req: Request) { return handle(req, getEvidence); }
export async function POST(req: Request) {
  return handle(req, async (a) => {
    need(a, "user");
    const e = await addEvidence(a, await body(req, evidenceSchema), await getEvidence(a), null);
    await audit(a, "evidence.added", e.code);
    return e;
  }, { mint: true });
}
export async function DELETE(req: Request) {
  return handle(req, async (a) => {
    need(a, "user");
    const id = z.uuid().parse(new URL(req.url).searchParams.get("id"));
    const gone = check(await a.db.from("evidence_items").delete().eq("id", id).eq("workspace_id", a.workspace).eq("visitor_id", a.visitor).select("code"));
    if (!gone.length) throw new HttpError(403, "Built-in demo evidence cannot be deleted.");
    await audit(a, "evidence.deleted", gone[0].code);
  });
}
