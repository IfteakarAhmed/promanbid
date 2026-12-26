// Saves the latest real model outputs of the built-in samples for the labelled "Recorded AI run" fallback.
import { writeFileSync } from "node:fs";
import postgres from "postgres";
import { dbOptions, loadEnv } from "./env.mjs";
const sql = postgres({ ...dbOptions(loadEnv().DATABASE_URL), max: 1 });
const rows = await sql`select distinct on (r.sample_key, a.agent) r.sample_key k, a.agent, a.output, a.provider, a.model, a.created_at at from ai_runs a join rfps r on r.id = a.rfp_id where a.status = 'ok' and a.output is not null and r.sample_key is not null order by r.sample_key, a.agent, a.created_at desc`;
const out = {};
for (const r of rows) (out[r.k] ??= {})[r.agent] = { output: r.output, provider: r.provider, model: r.model, at: r.at };
writeFileSync("lib/recorded.json", JSON.stringify(out, null, 1) + "\n");
console.log(Object.entries(out).map(([k, v]) => `${k}: ${Object.keys(v)}`).join(" | "));
await sql.end();
