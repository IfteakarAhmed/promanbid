"use client";
export async function api<R = unknown>(path: string, data?: unknown, method?: string): Promise<R> {
  let r: Response;
  try { r = await fetch(path, { method: method ?? (data === undefined ? "GET" : "POST"), headers: data === undefined ? undefined : { "content-type": "application/json" }, body: data === undefined ? undefined : JSON.stringify(data) }); }
  catch { throw new Error("No connection. Check your internet and try again."); }
  const j = await r.json().catch(() => null);
  if (!r.ok) throw new Error(j?.error ?? "Something went wrong. Please try again.");
  return j as R;
}
