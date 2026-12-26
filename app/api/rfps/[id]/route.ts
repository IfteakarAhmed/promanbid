import { audit, handle, need } from "@/lib/server";
import { getRfp, loadCase, short } from "@/lib/pipeline";

type P = { params: Promise<{ id: string }> };
export async function GET(req: Request, { params }: P) { return handle(req, async (a) => loadCase(a, (await params).id)); }
export async function DELETE(req: Request, { params }: P) {
  return handle(req, async (a) => {
    need(a, "user");
    const { id } = await params;
    await getRfp(a, id);
    const { error } = await a.db.from("rfps").delete().eq("id", id);
    if (error) throw new Error(error.message);
    await audit(a, "rfp.deleted", `case ${short(id)}`);
  });
}
