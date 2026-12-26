import "server-only";
import { check, publicDemoActor, type Actor } from "./server";

export type AuditRow = { seq: number; actor: string; action: string; target: string; created_at: string; prev_hash: string; hash: string };
export async function auditPage(a: Actor, page: number) {
  return check(await a.db.from("audit_logs").select("seq, actor, action, target, created_at, prev_hash, hash").eq("workspace_id", a.workspace).order("seq", { ascending: false }).range(page * 25, page * 25 + 24)) as AuditRow[];
}
export async function verifyChain(a: Actor) {
  const rows = check(await a.db.rpc("verify_audit", { p_ws: a.workspace })) as { ok: boolean; entries: number; broken_at: number | null }[];
  return rows[0];
}
export type Run = { id: string; rfp_id: string | null; agent: string; prompt_version: string; provider: string | null; model: string | null; tokens_in: number; tokens_out: number; latency_ms: number; cost_usd: number; status: string; error: string | null; created_at: string };
export async function runs(a: Actor, limit = 1000) {
  return check(await a.db.from("ai_runs").select("id, rfp_id, agent, prompt_version, provider, model, tokens_in, tokens_out, latency_ms, cost_usd, status, error, created_at").eq("workspace_id", a.workspace).order("created_at", { ascending: false }).limit(limit)) as Run[];
}
/** Average over cases that really called a model. Cached stages are excluded so the figure is not flattered. */
export function summarise(rows: Run[]) {
  const live = rows.filter((r) => r.tokens_out > 0);
  const full = new Set(live.filter((r) => r.agent === "requirement").map((r) => r.rfp_id).filter(Boolean));
  const used = live.filter((r) => full.has(r.rfp_id));
  const sum = (k: "cost_usd" | "tokens_in" | "tokens_out") => used.reduce((n, r) => n + Number(r[k]), 0);
  return { cases: full.size, avgCostUsd: full.size ? sum("cost_usd") / full.size : 0, tokensIn: sum("tokens_in"), tokensOut: sum("tokens_out") };
}
export async function costSummary() {
  try { return summarise(await runs(await publicDemoActor())); } catch { return null; }
}
