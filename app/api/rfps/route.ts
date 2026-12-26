import { z } from "zod";
import { audit, body, check, clientIp, handle, HttpError, limit, need, sha } from "@/lib/server";
import { LIMITS } from "@/lib/pricing";
import { SAMPLES } from "@/lib/samples";
import { short } from "@/lib/pipeline";
import { detectMeta, MAX_CHARS, redact } from "@/lib/text";

const schema = z.object({ text: z.string().max(MAX_CHARS).optional(), sample: z.enum(["sample", "second"]).optional(), consent: z.literal(true) });
export async function POST(req: Request) {
  return handle(req, async (a) => {
    need(a, "user");
    const b = await body(req, schema);
    const raw = b.sample ? SAMPLES[b.sample] : (b.text ?? "").trim();
    if (raw.length < 80) throw new HttpError(400, "Paste at least a few sentences of the RFP.");
    const { text, removed } = redact(raw);
    const hash = sha(text.replace(/\s+/g, " "));
    const find = () => a.db.from("rfps").select("id").eq("workspace_id", a.workspace).eq("visitor_id", a.visitor).eq("content_hash", hash).maybeSingle();
    const existing = await find();
    if (existing.data) return { id: existing.data.id, existing: true };
    if (a.demo) {
      await limit(`rfp-ip:${await clientIp()}`, LIMITS.rfpsPerIpHour, 3600, "This network has reached the hourly demo limit. Please try again later.");
      await limit(`rfp:${a.visitor}`, LIMITS.rfpsPerVisitorHour, 3600, "You have reached the hourly demo limit. Please try again later.");
    }
    const m = detectMeta(text);
    const ins = await a.db.from("rfps").insert({ workspace_id: a.workspace, visitor_id: a.visitor, title: m.title ?? "Untitled RFP", buyer: m.buyer, body: text, content_hash: hash, sample_key: b.sample ?? null, deadline_utc: m.deadline_utc, deadline_local: m.deadline_local, time_zone: m.time_zone, notes: { removed, zone_assumed: m.zone_assumed } }).select("id").single();
    if (ins.error?.code === "23505") return { id: check(await find()).id, existing: true }; // two clicks at the same moment
    const { id } = check(ins);
    await audit(a, "rfp.received", `case ${short(id)}: ${b.sample ? `built-in ${b.sample} RFP` : "pasted text"}`);
    return { id };
  }, { mint: true });
}
export async function GET(req: Request) {
  return handle(req, async (a) => {
    const page = Math.max(0, Number(new URL(req.url).searchParams.get("page")) || 0);
    return check(await a.db.from("rfps").select("id, title, buyer, status, deadline_utc, decision, created_at").eq("workspace_id", a.workspace).eq("visitor_id", a.visitor).order("created_at", { ascending: false }).range(page * 20, page * 20 + 19));
  });
}
