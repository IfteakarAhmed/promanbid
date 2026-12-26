import { z } from "zod";
import { audit, check, handle, HttpError, need } from "@/lib/server";
import { getMemories } from "@/lib/pipeline";

export async function GET(req: Request) { return handle(req, getMemories); }
export async function DELETE(req: Request) {
  return handle(req, async (a) => {
    need(a, "user");
    const id = z.uuid().parse(new URL(req.url).searchParams.get("id"));
    const gone = check(await a.db.from("memories").delete().eq("id", id).eq("workspace_id", a.workspace).eq("visitor_id", a.visitor).select("id"));
    if (!gone.length) throw new HttpError(404, "Not found.");
    await audit(a, "memory.deleted", id.slice(0, 8));
  });
}
