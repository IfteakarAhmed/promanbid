// Small cookie-keeping HTTP client for scripts. BASE_URL defaults to production.
// VERIFY_IP pins the hostname to one address for networks that cannot reach the default one.
import dns from "node:dns";
export const BASE = process.env.BASE_URL ?? "https://promanbid.vercel.app";
if (process.env.VERIFY_IP) {
  const real = dns.lookup, host = new URL(BASE).hostname;
  dns.lookup = (h, o, cb) => {
    const done = typeof o === "function" ? o : cb, all = typeof o === "object" && o?.all;
    if (h !== host) return real(h, o, cb);
    return all ? done(null, [{ address: process.env.VERIFY_IP, family: 4 }]) : done(null, process.env.VERIFY_IP, 4);
  };
}
export function client() {
  const jar = new Map();
  return async function call(path, data, method = data === undefined ? "GET" : "POST") {
    const r = await fetch(BASE + path, { method, redirect: "manual", signal: AbortSignal.timeout(115000), headers: { cookie: [...jar].map(([k, v]) => `${k}=${v}`).join("; "), ...(data !== undefined ? { "content-type": "application/json" } : {}) }, body: data === undefined || method === "GET" ? undefined : JSON.stringify(data) });
    for (const c of r.headers.getSetCookie()) { const [kv] = c.split(";"); const i = kv.indexOf("="); jar.set(kv.slice(0, i), kv.slice(i + 1)); }
    const text = await r.text();
    let json = null; try { json = JSON.parse(text); } catch { /* page or file */ }
    return { status: r.status, text, json };
  };
}
export async function runCase(call, input) {
  const t0 = Date.now(), ms = {};
  const c = await call("/api/rfps", { ...input, consent: true });
  if (c.status !== 200) throw new Error(`create ${c.status} ${c.text.slice(0, 200)}`);
  let last;
  for (const s of ["analyse", "draft", "critique"]) {
    const t = Date.now();
    last = await call(`/api/rfps/${c.json.id}/${s}`, {});
    ms[s] = Date.now() - t;
    if (last.status !== 200) throw new Error(`${s} ${last.status} ${last.text.slice(0, 200)}`);
    if (last.json.rfp.status === "not_rfp") break;
  }
  return { id: c.json.id, data: last.json, ms, total: Date.now() - t0 };
}
