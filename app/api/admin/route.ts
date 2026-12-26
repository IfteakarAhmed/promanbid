import { z } from "zod";
import { audit, body, check, handle, HttpError, need } from "@/lib/server";

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("kb_add"), title: z.string().trim().min(3).max(120), body: z.string().trim().min(10).max(1500) }),
  z.object({ action: z.literal("kb_delete"), id: z.uuid() }),
]);
export async function POST(req: Request) {
  return handle(req, async (a) => {
    need(a, "admin");
    const b = await body(req, schema);
    if (a.demo) throw new HttpError(403, "The shared demo knowledge base is read-only, so one visitor cannot change it for the next. In your own workspace this works.");
    if (b.action === "kb_add") check(await a.db.from("kb_documents").insert({ workspace_id: a.workspace, title: b.title, body: b.body, source: "Added by admin" }).select("id"));
    else check(await a.db.from("kb_documents").delete().eq("id", b.id).eq("workspace_id", a.workspace).select("id"));
    await audit(a, b.action === "kb_add" ? "kb.added" : "kb.deleted", b.action === "kb_add" ? "knowledge base entry" : b.id.slice(0, 8));
  });
}
