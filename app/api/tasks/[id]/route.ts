import { z } from "zod";
import { audit, body, check, handle, need } from "@/lib/server";
import { getRfp, loadCase, short } from "@/lib/pipeline";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(req, async (a) => {
    need(a, "user");
    const id = z.uuid().parse((await params).id);
    const b = await body(req, z.object({ status: z.enum(["open", "done"]) }));
    const t = check(await a.db.from("tasks").select("rfp_id").eq("id", id).maybeSingle());
    await getRfp(a, t.rfp_id);
    check(await a.db.from("tasks").update({ status: b.status }).eq("id", id).select("id"));
    await audit(a, `task.${b.status}`, `case ${short(t.rfp_id)}`);
    return loadCase(a, t.rfp_id);
  });
}
