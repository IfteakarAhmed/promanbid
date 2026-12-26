import { readFileSync, readdirSync } from "node:fs";
import postgres from "postgres";
import { dbOptions, loadEnv } from "./env.mjs";
const url = loadEnv().DATABASE_URL;
for (const port of [undefined, 5432]) {
  const sql = postgres({ ...dbOptions(url, port), max: 1, onnotice: () => {} });
  try {
    for (const f of readdirSync("db").filter((x) => x.endsWith(".sql")).sort()) {
      await sql.begin((tx) => tx.unsafe(readFileSync(`db/${f}`, "utf8")));
      console.log("applied", f);
    }
    const t = await sql`select count(*)::int n, bool_and(rowsecurity) rls from pg_tables where schemaname = 'public'`;
    console.log("public tables", t[0].n, "all RLS", t[0].rls);
    await sql.end();
    process.exit(0);
  } catch (e) {
    console.error(port ?? "default port", e.code ?? "", e.message);
    await sql.end({ timeout: 2 });
  }
}
process.exit(1);
