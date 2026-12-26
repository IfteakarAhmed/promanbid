import { z } from "zod";
import { NextResponse } from "next/server";
import { audit, body, clientIp, endDemo, fail, getActor, HttpError, limit, realClient, startDemo } from "@/lib/server";

const schema = z.object({ role: z.enum(["viewer", "user", "admin"]).optional(), reset: z.boolean().optional() });
export async function POST(req: Request) {
  try {
    const origin = req.headers.get("origin");
    if (origin && new URL(origin).host !== req.headers.get("host")) throw new HttpError(403, "Cross-site request refused.");
    await limit(`session:${await clientIp()}`, 120, 3600, "Too many demo sessions from this network. Please try again later.");
    const b = await body(req, schema);
    if (b.reset) {
      const a = await getActor();
      if (!a?.demo) throw new HttpError(400, "There is no demo session to reset.");
      if (a.role === "viewer") throw new HttpError(403, "Viewers cannot change anything.");
      for (const t of ["rfps", "memories", "evidence_items"]) {
        const { error } = await a.db.from(t).delete().eq("workspace_id", a.workspace).eq("visitor_id", a.visitor);
        if (error) throw new Error(error.message);
      }
      await audit(a, "demo.reset", "this visitor's demo data");
      return NextResponse.json({ ok: true });
    }
    const s = await startDemo(b.role ?? "user");
    return NextResponse.json({ role: s.role });
  } catch (e) { return fail(e); }
}
export async function GET() {
  try { const a = await getActor(); return NextResponse.json(a ? { role: a.role, name: a.name, demo: a.demo } : null); } catch (e) { return fail(e); }
}
export async function DELETE() {
  try { await endDemo(); await (await realClient()).auth.signOut(); return NextResponse.json({ ok: true }); } catch (e) { return fail(e); }
}
