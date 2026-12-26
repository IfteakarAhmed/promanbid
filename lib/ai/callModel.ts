import "server-only";
import { z } from "zod";
import { costOf, LIMITS } from "../pricing";
import { sha, type Actor } from "../server";

export type CallResult<T> = { ok: true; data: T; mode: "live" | "cached"; provider: string; model: string; at: string; ms: number; responses: number } | { ok: false; reason: string; responses: number };
type Raw = { text: string; tin: number; tout: number };
class ProviderError extends Error {}

async function gemini(key: string, model: string, system: string, input: string, signal: AbortSignal): Promise<Raw> {
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: "POST", signal, headers: { "x-goog-api-key": key, "content-type": "application/json" },
    body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents: [{ role: "user", parts: [{ text: input }] }], generationConfig: { responseMimeType: "application/json", temperature: 0.1, maxOutputTokens: 12000 } }),
  });
  if (!r.ok) throw new ProviderError(`http ${r.status}`);
  const j = await r.json();
  const u = j.usageMetadata ?? {};
  return { text: (j.candidates?.[0]?.content?.parts ?? []).filter((p: { thought?: boolean }) => !p.thought).map((p: { text?: string }) => p.text ?? "").join(""), tin: u.promptTokenCount ?? 0, tout: (u.candidatesTokenCount ?? 0) + (u.thoughtsTokenCount ?? 0) };
}
async function anthropic(key: string, model: string, system: string, input: string, signal: AbortSignal): Promise<Raw> {
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST", signal, headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({ model, max_tokens: 12000, system, messages: [{ role: "user", content: input }] }),
  });
  if (!r.ok) throw new ProviderError(`http ${r.status}`);
  const j = await r.json();
  return { text: (j.content ?? []).filter((c: { type: string }) => c.type === "text").map((c: { text: string }) => c.text).join(""), tin: j.usage?.input_tokens ?? 0, tout: j.usage?.output_tokens ?? 0 };
}
const PROVIDERS: Record<string, typeof gemini> = { gemini, google: gemini, anthropic };

function parse<T>(schema: z.ZodType<T>, text: string): T | null {
  const from = text.indexOf("{"), to = text.lastIndexOf("}");
  if (from < 0 || to < from) return null;
  try { const r = schema.safeParse(JSON.parse(text.slice(from, to + 1))); return r.success ? r.data : null; } catch { return null; }
}

/** The only way the app reaches a model. Cache, spend cap, budget, timeout, one JSON retry, backup provider, run log. */
export async function callModel<T>(o: { actor: Actor; rfpId: string; agent: string; prompt: { version: string; system: string }; input: string; schema: z.ZodType<T>; budget: number }): Promise<CallResult<T>> {
  const { actor, agent, prompt } = o;
  const hash = sha([agent, prompt.version, prompt.system, o.input].join("\u0000"));
  const log = (row: Record<string, unknown>) => actor.db.from("ai_runs").insert({ workspace_id: actor.workspace, rfp_id: o.rfpId, visitor_id: actor.visitor, agent, prompt_version: prompt.version, input_hash: hash, ...row }).then(({ error }) => { if (error) console.error("ai_runs insert", error.message); });

  const { data: hit } = await actor.db.from("ai_runs").select("output, provider, model, created_at").eq("workspace_id", actor.workspace).eq("input_hash", hash).eq("status", "ok").not("output", "is", null).order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (hit) {
    const cached = o.schema.safeParse(hit.output);
    if (cached.success) { await log({ status: "cached", provider: hit.provider, model: hit.model }); return { ok: true, data: cached.data, mode: "cached", provider: hit.provider, model: hit.model, at: hit.created_at, ms: 0, responses: 0 }; }
  }
  const { data: spent } = await actor.db.rpc("spend_today");
  if (Number(spent ?? 0) >= LIMITS.dailySpendUsd) { await log({ status: "blocked", error: "daily spend cap" }); return { ok: false, reason: "daily spend cap reached", responses: 0 }; }

  const chain = [[process.env.AI_PROVIDER, process.env.AI_API_KEY, process.env.AI_MODEL], [process.env.AI_BACKUP_PROVIDER, process.env.AI_BACKUP_API_KEY, process.env.AI_BACKUP_MODEL]].filter((c): c is [string, string, string] => !!(c[0] && c[1] && c[2] && PROVIDERS[c[0]]));
  let responses = 0, reason = "no provider configured";
  for (const [provider, key, model] of chain) {
    for (let attempt = 0; attempt < 2; attempt++) {
      if (responses >= o.budget) return { ok: false, reason: "call budget reached", responses };
      const t0 = Date.now();
      try {
        const raw = await PROVIDERS[provider](key, model, prompt.system, o.input, AbortSignal.timeout(25_000));
        responses++;
        const ms = Date.now() - t0;
        const data = parse(o.schema, raw.text);
        await log({ provider, model, tokens_in: raw.tin, tokens_out: raw.tout, latency_ms: ms, cost_usd: costOf(model, raw.tin, raw.tout), status: data ? "ok" : "malformed", output: data });
        if (data) return { ok: true, data, mode: "live", provider, model, at: new Date().toISOString(), ms, responses };
        reason = "malformed JSON"; // retried once on the same provider, then the backup
      } catch (e) {
        reason = e instanceof ProviderError ? e.message : e instanceof Error && e.name === "TimeoutError" ? "timeout" : "network error";
        await log({ provider, model, latency_ms: Date.now() - t0, status: "error", error: reason });
        break; // no retry on rate limits, timeouts or outages: go to the backup at once
      }
    }
  }
  return { ok: false, reason, responses };
}
