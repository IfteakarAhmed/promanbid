import { NextResponse } from "next/server";
import { check, fail, getActor, publicDemoActor } from "@/lib/server";
import { auditPage, verifyChain } from "@/lib/stats";

/** Public for the demo workspace. A signed-in member sees only their own workspace. */
export async function GET(req: Request) {
  try {
    const a = (await getActor()) ?? (await publicDemoActor());
    const u = new URL(req.url).searchParams;
    if (u.get("verify")) return NextResponse.json(check({ data: await verifyChain(a), error: null }));
    return NextResponse.json(await auditPage(a, Math.max(0, Number(u.get("page")) || 0)));
  } catch (e) { return fail(e); }
}
