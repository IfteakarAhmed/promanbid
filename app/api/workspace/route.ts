import { audit, check, endDemo, handle, HttpError, need, realClient } from "@/lib/server";

const TABLES = ["rfps", "addenda", "requirements", "answers", "answer_versions", "approvals", "tasks", "comments", "memories", "evidence_items"];
export async function GET(req: Request) {
  return handle(req, async (a) => {
    const mine = a.demo ? check(await a.db.from("rfps").select("id").eq("visitor_id", a.visitor)).map((r) => r.id as string) : null;
    const answers = mine ? (mine.length ? check(await a.db.from("answers").select("id").in("rfp_id", mine)).map((r) => r.id as string) : []) : null;
    const out: Record<string, unknown> = { exported_at: new Date().toISOString() };
    for (const t of TABLES) {
      let q = a.db.from(t).select("*").eq("workspace_id", a.workspace).limit(1000);
      if (mine) {
        if (["rfps", "memories", "evidence_items"].includes(t)) q = q.eq("visitor_id", a.visitor);
        else if (["answer_versions", "comments"].includes(t)) q = q.in("answer_id", answers!);
        else q = q.in("rfp_id", mine);
      }
      out[t] = check(await q);
    }
    if (a.role !== "viewer") await audit(a, "data.exported", "JSON export");
    return new Response(JSON.stringify(out, null, 2), { headers: { "content-type": "application/json", "content-disposition": 'attachment; filename="promanbid-export.json"', "cache-control": "no-store" } });
  });
}
export async function DELETE(req: Request) {
  return handle(req, async (a) => {
    need(a, "admin");
    if (a.demo) throw new HttpError(403, "The shared demo workspace cannot be deleted. Use Reset demo to erase your own demo data.");
    await audit(a, "workspace.deleted", "all workspace data");
    const { error } = await a.db.rpc("delete_workspace");
    if (error) throw new Error(error.message);
    await endDemo();
    await (await realClient()).auth.signOut();
  });
}
