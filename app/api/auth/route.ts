import { z } from "zod";
import { NextResponse } from "next/server";
import { body, clientIp, endDemo, fail, HttpError, limit, realClient } from "@/lib/server";

const schema = z.object({ mode: z.enum(["signin", "signup"]), email: z.email().max(200), password: z.string().min(10).max(200), workspace: z.string().max(120).optional() });
export async function POST(req: Request) {
  try {
    const origin = req.headers.get("origin");
    if (origin && new URL(origin).host !== req.headers.get("host")) throw new HttpError(403, "Cross-site request refused.");
    await limit(`auth:${await clientIp()}`, 10, 900, "Too many attempts. Please wait 15 minutes.");
    const b = await body(req, schema);
    const db = await realClient();
    if (b.mode === "signup") {
      const { data, error } = await db.auth.signUp({ email: b.email, password: b.password });
      if (error) throw new HttpError(400, "The account could not be created. Check the email and use a longer password.");
      if (!data.session) return NextResponse.json({ confirm: true });
    } else {
      const { error } = await db.auth.signInWithPassword({ email: b.email, password: b.password });
      if (error) throw new HttpError(401, "The email or password is wrong, or the email is not confirmed yet.");
    }
    const { error } = await db.rpc("ensure_workspace", { p_name: b.workspace ?? "" });
    if (error) throw new Error(error.message);
    await endDemo();
    return NextResponse.json({ ok: true });
  } catch (e) { return fail(e); }
}
