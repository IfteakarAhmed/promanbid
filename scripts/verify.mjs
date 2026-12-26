// Runs against production without any stored cookies. Real output goes to docs/EVIDENCE.md and lib/verify-results.json.
import { createHmac } from "node:crypto";
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import postgres from "postgres";
import { BASE, client, runCase } from "./client.mjs";
import { dbOptions, loadEnv } from "./env.mjs";
const env = loadEnv();
const DEMO = "00000000-0000-4000-8000-000000000001", OTHER = "00000000-0000-4000-8000-000000000002";
const t0 = Date.now(), rows = [], claims = {};
const claimParts = {};
function ok(name, pass, detail = "", claim) {
  rows.push({ name, pass: !!pass, detail });
  if (claim) (claimParts[claim] ??= []).push({ name, pass: !!pass });
  console.log(pass ? "PASS" : "FAIL", name, detail);
}
async function group(name, fn, claim) { try { await fn(); } catch (e) { ok(`${name} ran to the end`, false, String(e.message).slice(0, 200), claim); } }

const ROUTES = { "/": "Find the one line that would reject your bid", "/app": "Bid workspace", "/features": "Features", "/demo-user": "Try PromanBid as a proposal lead", "/demo-admin": "Try PromanBid as an admin", "/admin": "Admin console", "/audit": "Audit log", "/data": "Data and privacy", "/security": "Security", "/architecture": "Architecture", "/docs": "Documentation", "/presentation": "PromanBid", "/pitchdeck": "PromanBid", "/prompt": "MASTER PROMPT: PromanBid" };
const pages = {};
const routes = group("Routes", () => Promise.all(Object.entries(ROUTES).map(async ([r, h]) => { const x = await client()(r); pages[r] = x.text; ok(`Route ${r}`, x.status === 200 && x.text.includes(h), `HTTP ${x.status}`); })));

const find = (d, words) => { const r = d.requirements.find((q) => q.source_quote.includes(words)); return { r, a: d.answers.find((x) => x.requirement_id === r?.id) }; };
const GAP = /\[GAP\b/;
const core = group("Core workflow", async () => {
  const call = client();
  const before = (await call("/api/audit")).json[0].seq;
  const c = await runCase(call, { sample: "sample" });
  let d = c.data;
  const url = `/api/rfps/${c.id}`, ans = (id, b) => call(`/api/answers/${id}`, b);
  const mode = d.rfp.modes.requirement.mode;
  ok("Core workflow reaches the human decision", d.rfp.status === "ready", `${(c.total / 1000).toFixed(1)} s, requirement stage: ${mode}`);
  ok("Buyer, deadline and time zone detected", d.rfp.buyer === "Nordlys Health Access Fund" && d.rfp.deadline_utc.startsWith("2027-02-26T13:00") && d.rfp.time_zone === "Europe/Copenhagen", "26 Feb 2027 14:00 Copenhagen", "F1");
  const iso = find(d, "ISO/IEC 27001 certificate");
  ok("Annex-only disqualifier is found", iso.r?.disqualifier && /Annex C/.test(iso.r.location), iso.r?.location, "F2");
  const exact = d.requirements.filter((r) => r.verified && d.rfp.body.replace(/\s+/g, " ").includes(r.source_quote.replace(/\s+/g, " "))).length;
  ok("Verified quotes really exist in the RFP", exact === d.requirements.filter((r) => r.verified).length && exact > 9, `${exact} of ${d.requirements.length} rows`, "F2");
  ok("Conflicting page limits are shown with a question", d.rfp.notes.conflicts.some((x) => /20 pages/.test(x.summary) && /15 pages/.test(x.summary) && x.question), "", "F2");
  ok("Expired certificate is flagged", d.readiness.blockers.some((b) => b.ref === iso.r.ref && /expires on 2027-02-15/.test(b.reason)), "", "F3");
  const training = find(d, "Data protection training");
  ok("An answer without proof contains [GAP", GAP.test(training.a.draft), training.a.draft.slice(0, 90), "F3");
  ok("Every cited evidence code exists", d.answers.every((a) => a.evidence_ids.every((e) => d.evidence.some((x) => x.code === e))), "", "F3");
  ok("Every draft has a critic verdict", d.answers.every((a) => a.critic?.reason), `${d.answers.filter((a) => a.critic?.repaired).length} repaired`, "F4");
  const open = d.answers.filter((a) => !GAP.test(a.draft));
  const [planted, honest] = await Promise.all([ans(open[0].id, { action: "check", draft: `${open[0].draft} We also hold a SOC 2 certificate.` }), ans(open[0].id, { action: "check", draft: open[0].draft })]);
  ok("Critic catches a planted false certificate", planted.json.critic.pass === false && /SOC 2/.test(planted.json.critic.offending_phrase), planted.json.critic.reason, "F4");
  ok("Critic accepts the unchanged draft", honest.json.critic.pass === true, "", "F4");
  ok("An answer with a gap cannot be approved", (await ans(training.a.id, { action: "approve" })).status === 409, "", "F5");

  const support = find(d, "Support (20 points)"), reg = find(d, "legally registered company");
  const sentence = reg.a.draft.slice(0, 60);
  const doc0 = (await call(`${url}/export`)).text;
  ok("An unapproved answer is absent from the export", !doc0.includes(sentence) && doc0.includes("Compliance matrix"), "", "F5");
  await ans(reg.a.id, { action: "assign", owner: "Tanvir Alam" });
  await ans(reg.a.id, { action: "comment", body: "Checked against the file copy." });
  d = (await ans(reg.a.id, { action: "approve" })).json;
  const regNow = d.answers.find((x) => x.id === reg.a.id);
  ok("Owner, comment and approval are saved", regNow.status === "approved" && regNow.owner === "Tanvir Alam" && d.comments.some((x) => x.answer_id === reg.a.id), "", "F5");
  ok("The approved answer is in the export", (await call(`${url}/export`)).text.includes(sentence), "", "F5");

  const edited = "We provide a twelve month support plan. Critical faults get a response within 4 hours, and an on-call engineer covers them at any time of day.";
  ok("An edit can be approved", (await ans(support.a.id, { action: "edit", draft: edited })).status === 200, "", "F6");
  const second = await runCase(call, { sample: "second" });
  const again = find(second.data, "Support (30 points)");
  ok("The approved edit is reused on a second, similar RFP", again.a?.from_memory && again.a.draft === edited, "label: From your approved answers", "F6");
  const stranger = client(); await stranger("/api/session", { role: "user" });
  ok("Another visitor cannot see that memory or case", (await stranger("/api/memories")).json.length === 0 && (await stranger(url)).status === 404, "", "F6");

  await Promise.all(open.filter((a) => a.id !== support.a.id && a.id !== reg.a.id).map((a) => ans(a.id, { action: "approve" })));
  d = (await call(url)).json;
  ok("Readiness stays at or below 49 while a disqualifier is open", d.readiness.score <= 49 && d.readiness.raw > 49 && d.readiness.capped, `raw ${d.readiness.raw}, shown ${d.readiness.score}`, "F7");
  ok("Gaps became tasks with an owner and a date before the deadline", d.tasks.length >= 2 && d.tasks.every((t) => t.owner && t.due_at < d.rfp.deadline_utc), d.tasks.map((t) => t.owner).join(", "), "F7");
  ok("Proof that expires too early is refused", (await ans(iso.a.id, { action: "proof", proof: { title: "ISO/IEC 27001 certificate", expires_on: "2027-01-01" } })).status === 400, "", "F7");
  await ans(iso.a.id, { action: "proof", proof: { title: "Renewed ISO/IEC 27001 certificate", issuer: "Fictional issuer", expires_on: "2028-12-31" } });
  d = (await ans(iso.a.id, { action: "approve" })).json;
  ok("Valid proof and approval lift the cap", d.readiness?.score > 49, `now ${d.readiness?.score}`, "F7");
  const csv = (await call(`${url}/export?format=csv`)).text;
  ok("The matrix exports as a file", csv.split("\r\n").length === d.requirements.length + 1, "", "F7");
  d = (await call(`${url}/addendum`, { sample: true })).json;
  const four = find(d, "four comparable"), ins = find(d, "professional indemnity");
  ok("An addendum moves the deadline and reopens the changed answer", d.rfp.deadline_utc.startsWith("2027-03-12T13:00") && four.a?.status === "needs_review" && GAP.test(four.a.draft), "12 Mar 2027");
  ok("Proof valid for the old deadline but not the new one is reopened", ins.a.status === "needs_review", "insurance, valid to 5 Mar 2027");
  const now = (await call("/api/audit")).json[0].seq;
  ok("New audit entries exist", now > before, `${now - before} entries`, "F8");

  const twice = client(); await twice("/api/session", { role: "user" });
  const text = d.rfp.body.replace("NHAF-2027-04", `NHAF-DOUBLE`).slice(0, 900) + "\nBidders must sign the form. Contact: test.person@mail.example";
  const [p, q] = await Promise.all([twice("/api/rfps", { text, consent: true }), twice("/api/rfps", { text, consent: true })]);
  ok("A double click creates one case", p.json.id && p.json.id === q.json.id, "", "F1");
  const pasted = (await twice(`/api/rfps/${p.json.id}`)).json;
  ok("Pasted text works and an email address is removed", pasted.rfp.notes.removed === 1 && !pasted.rfp.body.includes("test.person"), "", "F1");
  ok("Data can be exported and deleted", (await twice("/api/workspace")).json.rfps.length === 1 && (await twice(`/api/rfps/${p.json.id}`, {}, "DELETE")).status === 200 && (await twice(`/api/rfps/${p.json.id}`)).status === 404);
});

const access = group("Access control", async () => {
  const sql = postgres({ ...dbOptions(env.DATABASE_URL), max: 2, onnotice: () => {} });
  try {
    const user = client(), viewer = client(), nobody = client();
    await Promise.all([user("/api/session", { role: "user" }), viewer("/api/session", { role: "viewer" })]);
    const [{ id }] = await sql`select id from rfps where workspace_id = ${OTHER} limit 1`;
    ok("A user is refused an admin action", (await user("/api/admin", { action: "kb_add", title: "Not allowed", body: "This must be refused." })).status === 403, "HTTP 403", "F8");
    ok("A viewer cannot create a case", (await viewer("/api/rfps", { sample: "sample", consent: true })).status === 403, "HTTP 403");
    ok("A user is refused another workspace's case", (await user(`/api/rfps/${id}`)).status === 404, "HTTP 404");
    ok("No session, no tenant data", (await nobody("/api/rfps")).status === 401, "HTTP 401");
    ok("A forged session cookie is refused", (await fetch(`${BASE}/api/rfps`, { headers: { cookie: `pb_demo=${Buffer.from(JSON.stringify({ role: "admin", visitor: "x", exp: 9e15 })).toString("base64url")}.forged` } })).status === 401, "HTTP 401");
    const mk = () => createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false } });
    const direct = mk();
    const pw = createHmac("sha256", env.SUPABASE_SECRET_KEY).update("demo-login:user").digest("base64url");
    const { error: signIn } = await direct.auth.signInWithPassword({ email: "demo-user@promanbid.example", password: pw });
    const own = await direct.from("evidence_items").select("id"), other = await direct.from("rfps").select("id").eq("workspace_id", OTHER);
    const kb = await direct.from("kb_documents").insert({ workspace_id: DEMO, title: "Refused", body: "Refused", source: "test" });
    const aud = await direct.from("audit_logs").delete().gt("seq", 0);
    const move = await direct.from("evidence_items").insert({ workspace_id: OTHER, code: "X", title: "X", kind: "X", body: "X" });
    ok("Row Level Security: own rows visible, other workspace empty", !signIn && own.data?.length >= 10 && other.data?.length === 0, "asked the database directly as the demo user");
    ok("Row Level Security: user cannot write admin tables, other workspaces or the audit log", kb.error && aud.error && move.error, "3 refusals");
    const anon = await mk().from("rfps").select("id");
    ok("The public key alone reads nothing", anon.error || anon.data.length === 0, anon.error?.code ?? "");
    const rls = await sql`select count(*)::int n from pg_tables where schemaname = 'public' and not rowsecurity`;
    ok("Row Level Security is on for every table", rls[0].n === 0);
    const roll = new Error("rollback");
    let broken, third = "allowed";
    await sql.begin(async (tx) => { // proves detection, then undoes everything
      await tx`alter table audit_logs disable trigger audit_append_only`;
      await tx`update audit_logs set target = 'tampered' where workspace_id = ${DEMO} and seq = 1`;
      broken = (await tx`select * from verify_audit(${DEMO})`)[0];
      throw roll;
    }).catch((e) => { if (e !== roll) throw e; });
    ok("Tampering with one entry breaks the chain", broken.ok === false && Number(broken.broken_at) === 1, "tested in a transaction that was rolled back", "F8");
    await sql.begin(async (tx) => {
      const [w] = await tx`insert into workspaces (name) values ('Free limit test') returning id`;
      for (const n of [1, 2]) await tx`insert into rfps (workspace_id, title, body, content_hash) values (${w.id}, 'Test', 'Test', ${"h" + n})`;
      try { await tx.savepoint((sp) => sp`insert into rfps (workspace_id, title, body, content_hash) values (${w.id}, 'Test', 'Test', 'h3')`); } catch (e) { third = e.message; }
      throw roll;
    }).catch((e) => { if (e !== roll) throw e; });
    ok("The Free plan stops the third RFP of the month", third === "PLAN_LIMIT", "tested in a transaction that was rolled back");
  } finally { await sql.end({ timeout: 2 }); }
}, "F8");

await Promise.all([routes, core, access]);
await group("Final checks", async () => {
  const v = (await client()("/api/audit?verify=1")).json;
  ok("The audit chain verifies", v.ok === true, `${v.entries} entries`, "F8");
  ok("The admin console shows live AI cost", /Cost per RFP/.test(pages["/admin"]) && /Review queue/.test(pages["/admin"]), "", "F8");
  const secrets = ["SUPABASE_SECRET_KEY", "DATABASE_URL", "AI_API_KEY", "AI_BACKUP_API_KEY", "VERCEL_OIDC_TOKEN"].map((k) => env[k]).concat(dbOptions(env.DATABASE_URL).password).filter((s) => s && s.length > 7);
  const files = [...new Set(Object.values(pages).join("").match(/\/_next\/static\/[^"'\\ )]+?\.(?:js|css)/g) ?? [])];
  const code = (await Promise.all(files.map((f) => client()(f)))).map((x) => x.text).join("") + Object.values(pages).join("");
  ok("The client bundle contains no secret value", files.length > 3 && !secrets.some((s) => code.includes(s)), `${files.length} files searched`);
  const history = execFileSync("git", ["log", "-p", "--all", "--no-color"], { maxBuffer: 1 << 28 }).toString();
  const tracked = execFileSync("git", ["ls-files"]).toString().split("\n");
  ok("Git history contains no secret value", history.length > 1000 && !secrets.some((s) => history.includes(s)) && !tracked.some((f) => /^\.env/.test(f) && f !== ".env.example"), `${tracked.length - 1} tracked files`);
});

for (const id of ["F1", "F2", "F3", "F4", "F5", "F6", "F7", "F8"]) { const p = claimParts[id] ?? []; const bad = p.filter((x) => !x.pass); claims[id] = { pass: p.length > 0 && !bad.length, detail: bad.length ? `Failed: ${bad.map((b) => b.name).join("; ")}.` : `${p.length} of ${p.length} checks passed.` }; }
const failed = rows.filter((r) => !r.pass), at = new Date().toISOString();
if (!process.env.NO_WRITE) {
  writeFileSync("lib/verify-results.json", JSON.stringify({ ran_at: at, base: BASE, claims }, null, 2) + "\n");
  const esc = (s) => String(s).replace(/\|/g, "/").replace(/[<>]/g, "");
  writeFileSync("docs/EVIDENCE.md", `## Test evidence\n\nReal output of \`scripts/verify.mjs\` against ${BASE}, run at ${at} in ${Math.round((Date.now() - t0) / 1000)} seconds. ${rows.length - failed.length} of ${rows.length} checks passed.\n\n| Check | Result | Detail |\n|---|---|---|\n${rows.map((r) => `| ${esc(r.name)} | ${r.pass ? "Pass" : "**Fail**"} | ${esc(r.detail)} |`).join("\n")}\n`);
}
console.log(`\n${rows.length - failed.length}/${rows.length} passed in ${Math.round((Date.now() - t0) / 1000)} s`, Object.entries(claims).map(([k, v]) => `${k}:${v.pass ? "pass" : "FAIL"}`).join(" "));
process.exit(failed.length ? 1 : 0);
