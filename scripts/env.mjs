// Loads .env.local without a dependency and without shell expansion. Never prints values.
import { readFileSync } from "node:fs";
export function loadEnv(file = ".env.local") {
  const out = {};
  for (const line of readFileSync(file, "utf8").split("\n")) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m) out[m[1]] = m[2].trim().replace(/^(["'])(.*)\1$/, "$2");
  }
  return out;
}
/** Splits at the last "@", because the password itself may contain "@". */
export function dbOptions(url, port) {
  const m = url.match(/^postgres(?:ql)?:\/\/([^:]+):(.*)@([^@:/]+):(\d+)\/([^?]+)/);
  if (!m) throw new Error("DATABASE_URL has an unexpected shape");
  let password = m[2];
  try { password = decodeURIComponent(password); } catch { /* raw password with a % sign */ }
  return { host: m[3], port: port ?? Number(m[4]), database: m[5], username: m[1], password, ssl: "require", prepare: false, max: 4, connect_timeout: 15 };
}
