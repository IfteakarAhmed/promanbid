import "server-only";
import { createHash, createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import { NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { LIMITS } from "./pricing";

export const DEMO_WORKSPACE = "00000000-0000-4000-8000-000000000001";
const URL_ = () => process.env.NEXT_PUBLIC_SUPABASE_URL!;
const PUB = () => process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;
const SECRET = () => process.env.SUPABASE_SECRET_KEY!;
export type Role = "viewer" | "user" | "admin";
export type Actor = { db: SupabaseClient; workspace: string; role: Role; name: string; demo: boolean; visitor: string };
export class HttpError extends Error { constructor(public status: number, message: string) { super(message); } }

let service: SupabaseClient | undefined;
/** Secret-key client. Only for seeding, demo sessions, rate limits and audit writes. */
export const serviceDb = () => (service ??= createClient(URL_(), SECRET(), { auth: { persistSession: false, autoRefreshToken: false } }));

const mac = (s: string) => createHmac("sha256", SECRET()).update(s).digest("base64url");
export const sha = (s: string) => createHash("sha256").update(s).digest("hex");

const demoClients = new Map<Role, { at: number; db: Promise<SupabaseClient> }>();
/** Signs in as the shared demo account of a role. The token stays on the server. */
export function demoDb(role: Role): Promise<SupabaseClient> {
  const hit = demoClients.get(role);
  if (hit && Date.now() - hit.at < 40 * 60_000) return hit.db;
  const db = (async () => {
    const c = createClient(URL_(), PUB(), { auth: { persistSession: false, autoRefreshToken: false } });
    const { error } = await c.auth.signInWithPassword({ email: `demo-${role}@promanbid.example`, password: mac(`demo-login:${role}`) });
    if (error) { demoClients.delete(role); throw new Error("demo sign-in failed: " + error.message); }
    return c;
  })();
  demoClients.set(role, { at: Date.now(), db });
  return db;
}

const COOKIE = "pb_demo";
export async function startDemo(role: Role) {
  const jar = await cookies();
  const old = readDemo(jar.get(COOKIE)?.value);
  const visitor = old?.visitor ?? randomUUID();
  const body = Buffer.from(JSON.stringify({ role, visitor, exp: Date.now() + LIMITS.sessionHours * 3600_000 })).toString("base64url");
  jar.set(COOKIE, `${body}.${mac(`session:${body}`)}`, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: LIMITS.sessionHours * 3600 });
  if (!old) await serviceDb().from("rfps").delete().eq("workspace_id", DEMO_WORKSPACE).neq("visitor_id", "").lt("created_at", new Date(Date.now() - LIMITS.demoRetentionHours * 3600_000).toISOString());
  return { role, visitor };
}
export async function endDemo() { (await cookies()).delete(COOKIE); }
function readDemo(raw?: string): { role: Role; visitor: string } | null {
  const [body, sig] = (raw ?? "").split(".");
  if (!body || !sig) return null;
  const want = Buffer.from(mac(`session:${body}`)), got = Buffer.from(sig);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
  const s = JSON.parse(Buffer.from(body, "base64url").toString()) as { role: Role; visitor: string; exp: number };
  return s.exp > Date.now() ? s : null;
}
export async function realClient() {
  const jar = await cookies();
  return createServerClient(URL_(), PUB(), { cookies: { getAll: () => jar.getAll(), setAll: (all) => { try { all.forEach((c) => jar.set(c.name, c.value, { ...c.options, httpOnly: true, secure: process.env.NODE_ENV === "production" })); } catch { /* read-only during page render */ } } } });
}
const NAMES: Record<Role, string> = { viewer: "Demo viewer", user: "Nusrat Karim", admin: "Shirin Akter" };

export async function getActor(opts: { mint?: boolean } = {}): Promise<Actor | null> {
  const jar = await cookies();
  let demo = readDemo(jar.get(COOKIE)?.value);
  if (!demo && jar.getAll().some((c) => c.name.startsWith("sb-"))) {
    const db = await realClient();
    const { data } = await db.auth.getUser();
    if (data.user) {
      await db.rpc("ensure_workspace", { p_name: "" });
      const { data: p } = await db.from("profiles").select("workspace_id, role, display_name").eq("id", data.user.id).maybeSingle();
      if (p) return { db: db as unknown as SupabaseClient, workspace: p.workspace_id, role: p.role, name: p.display_name, demo: false, visitor: "" };
    }
  }
  if (!demo && opts.mint) demo = await startDemo("user");
  if (!demo) return null;
  return { db: await demoDb(demo.role), workspace: DEMO_WORKSPACE, role: demo.role, name: NAMES[demo.role], demo: true, visitor: demo.visitor };
}
export async function publicDemoActor(): Promise<Actor> {
  return { db: await demoDb("viewer"), workspace: DEMO_WORKSPACE, role: "viewer", name: "Public visitor", demo: true, visitor: "" };
}
const RANK = { viewer: 0, user: 1, admin: 2 };
export function need(actor: Actor, role: Role) {
  if (RANK[actor.role] < RANK[role]) throw new HttpError(403, role === "admin" ? "Only an admin can do this." : "Viewers cannot change anything.");
}
export async function audit(a: Actor, action: string, target: string) {
  const who = a.demo ? `${a.name} (demo ${a.visitor.slice(0, 4)})` : a.name;
  const { error } = await serviceDb().rpc("append_audit", { p_ws: a.workspace, p_actor: who, p_action: action, p_target: target });
  if (error) throw new Error("audit write failed: " + error.message);
}
export async function limit(key: string, max: number, seconds: number, message: string) {
  const { data, error } = await serviceDb().rpc("hit_limit", { p_key: sha(key + SECRET()).slice(0, 40), p_max: max, p_seconds: seconds });
  if (error) throw new Error("rate limit failed: " + error.message);
  if (!data) throw new HttpError(429, message);
}
export async function clientIp() {
  const h = await headers();
  return h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
}
export function check<T>(r: { data: T; error: { message: string; code?: string } | null }): NonNullable<T> {
  if (r.error) {
    if (r.error.message.includes("PLAN_LIMIT")) throw new HttpError(402, "Your plan's monthly RFP limit is reached. See the plans on the pitch deck page.");
    throw new Error(r.error.message);
  }
  if (r.data === null) throw new HttpError(404, "Not found.");
  return r.data as NonNullable<T>;
}
/** One wrapper for all API routes: same-origin check, session, safe errors. */
export async function handle(req: Request, fn: (a: Actor) => Promise<unknown>, opts: { mint?: boolean } = {}) {
  try {
    if (req.method !== "GET") {
      const origin = req.headers.get("origin");
      if (origin && new URL(origin).host !== req.headers.get("host")) throw new HttpError(403, "Cross-site request refused.");
    }
    const actor = await getActor({ mint: opts.mint });
    if (!actor) throw new HttpError(401, "Start a demo session or sign in first.");
    if (req.method !== "GET") await limit(`w:${actor.demo ? actor.visitor : actor.workspace}`, LIMITS.writesPerVisitorMinute, 60, "Too many changes in a minute. Please wait a moment.");
    const out = await fn(actor);
    return out instanceof Response ? out : NextResponse.json(out ?? { ok: true });
  } catch (e) { return fail(e); }
}
export function fail(e: unknown) {
  if (e instanceof HttpError) return NextResponse.json({ error: e.message }, { status: e.status });
  if (e instanceof z.ZodError) return NextResponse.json({ error: "Please check the form: " + (e.issues[0]?.path.join(".") || "input") + " is not valid." }, { status: 400 });
  console.error("api error", e instanceof Error ? e.message.slice(0, 300) : "unknown");
  return NextResponse.json({ error: "Something went wrong on our side. Please try again." }, { status: 500 });
}
export async function body<T extends z.ZodType>(req: Request, schema: T): Promise<z.infer<T>> {
  if (Number(req.headers.get("content-length") ?? 0) > 120_000) throw new HttpError(413, "That is too large.");
  let j: unknown;
  try { j = await req.json(); } catch { throw new HttpError(400, "Please send JSON."); }
  return schema.parse(j);
}
