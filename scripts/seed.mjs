// Seeds the fictional demo workspace, demo accounts, an isolation-test workspace and the knowledge base. Re-runnable.
import { createHmac, createHash } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import postgres from "postgres";
import { dbOptions, loadEnv } from "./env.mjs";
const env = loadEnv();
const DEMO = "00000000-0000-4000-8000-000000000001", OTHER = "00000000-0000-4000-8000-000000000002";
const sql = postgres({ ...dbOptions(env.DATABASE_URL), onnotice: () => {} });
const admin = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
export const demoPassword = (role) => createHmac("sha256", env.SUPABASE_SECRET_KEY).update(`demo-login:${role}`).digest("base64url");

const team = [["Nusrat Karim", "Proposal lead"], ["Tanvir Alam", "Compliance"], ["Rehana Sultana", "Finance"], ["Imran Hossain", "HR"], ["Farid Uddin", "Engineering"], ["Shirin Akter", "Management"]].map(([name, role]) => ({ name, role }));
await sql`insert into workspaces (id, name, plan, is_demo, team) values (${DEMO}, 'Meghna Soft Ltd (fictional)', 'organisation', true, ${sql.json(team)}), (${OTHER}, 'Isolation test workspace', 'free', false, '[]')
  on conflict (id) do update set name = excluded.name, plan = excluded.plan, is_demo = excluded.is_demo, team = excluded.team`;

const users = [["viewer", DEMO, "viewer", "Demo viewer"], ["user", DEMO, "user", "Nusrat Karim"], ["admin", DEMO, "admin", "Shirin Akter"], ["other", OTHER, "admin", "Isolation tester"]];
await Promise.all(users.map(async ([key, ws, role, name]) => {
  const email = `demo-${key}@promanbid.example`, password = demoPassword(key);
  let [u] = await sql`select id from auth.users where email = ${email}`;
  if (!u) { const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true }); if (error) throw error; u = data.user; }
  else { const { error } = await admin.auth.admin.updateUserById(u.id, { password }); if (error) throw error; }
  await sql`insert into profiles (id, workspace_id, role, display_name) values (${u.id}, ${ws}, ${role}, ${name}) on conflict (id) do update set workspace_id = excluded.workspace_id, role = excluded.role, display_name = excluded.display_name`;
}));

const ev = [
  ["EV-01", "Certificate of incorporation and trade licence", "Registration", "Meghna Soft Ltd is a private limited company registered in Bangladesh in 2014. The trade licence is current. Copies of the registration certificate and trade licence are on file.", "Fictional registrar", "2027-06-30", []],
  ["EV-02", "Audited financial statements, 2024-25 and 2025-26", "Finance", "Audited financial statements for the last two financial years, July 2024 to June 2025 and July 2025 to June 2026. Both audit opinions are unqualified.", "Fictional audit firm", null, []],
  ["EV-03", "ISO/IEC 27001 certificate", "Certificate", "ISO/IEC 27001 information security certificate covering software development and hosting at the Dhaka office.", "Fictional certification body", "2027-02-15", []],
  ["EV-04", "Project: clinic visit booking platform", "Past project", "Comparable web platform project for Shapla Community Clinics, completed in 2023. Booked patient visits at 6 clinics. Staff could keep booking offline and the platform synchronised data when the connection returned.", "Shapla Community Clinics", null, ["Shapla Community Clinics"]],
  ["EV-05", "Project: relief grants portal", "Past project", "Comparable web platform project for Padma Relief Network, completed in 2024. Handled grant applications and approvals for 9 field offices.", "Padma Relief Network", null, ["Padma Relief Network"]],
  ["EV-06", "Project: skills learning platform", "Past project", "Comparable web platform project for Jamuna Skills Trust, completed in 2025. Offline lessons and progress reports for trainees.", "Jamuna Skills Trust", null, ["Jamuna Skills Trust"]],
  ["EV-07", "CV: Farhana Yasmin, project manager", "CV", "Farhana Yasmin, project manager, 9 years of experience managing software projects. Managed the Shapla Community Clinics and Jamuna Skills Trust projects.", "HR", null, []],
  ["EV-08", "CV: Arif Chowdhury, lead engineer", "CV", "Arif Chowdhury, lead engineer, 7 years of experience. Designed the offline data synchronisation used in the Shapla Community Clinics platform.", "HR", null, []],
  ["EV-09", "Support and maintenance policy", "Policy", "Support plan and policy: critical faults get a response within 4 hours and serious faults within 1 working day. Support runs Sunday to Thursday, 9:00 to 18:00 Dhaka time, with an on-call engineer for critical faults. Standard support term is twelve months.", "Meghna Soft Ltd", null, []],
  ["EV-10", "Professional indemnity insurance", "Insurance", "Professional indemnity insurance policy covering software services.", "Fictional insurer", "2027-03-05", []],
];
await Promise.all(ev.map(([code, title, kind, body, issuer, expires, clients]) =>
  sql`insert into evidence_items (workspace_id, code, title, kind, body, issuer, expires_on, clients) values (${DEMO}, ${code}, ${title}, ${kind}, ${body}, ${issuer}, ${expires}, ${sql.json(clients)})
    on conflict (workspace_id, visitor_id, code) do update set title = excluded.title, kind = excluded.kind, body = excluded.body, issuer = excluded.issuer, expires_on = excluded.expires_on, clients = excluded.clients`));

const P = "PromanBid domain rules", S = "Sample";
const kb = [
  ["Four kinds of requirement", "Classify each requirement as Mandatory (pass or fail), Scored (has points or weight), Format (pages, font, language, file type) or Submission (deadline, copies, portal, signatures).", P],
  ["Words that signal an obligation", "Shall, must, required, and failure to provide will result in rejection signal a mandatory requirement. Should and preferred do not.", P],
  ["Read every annex", "Disqualifying requirements such as certificates and signed forms often appear only in an annex. Read each annex as carefully as the body.", P],
  ["Evidence must be valid on the deadline", "A certificate, licence or insurance policy has to be valid on the submission deadline, not only today. Start a renewal as soon as a gap is found.", P],
  ["Never invent experience", "Claim only projects, clients, staff and certificates that the evidence library proves. Missing proof is written as a gap with an owner.", P],
  ["Conflicting page limits", "When the body and an annex give a different page limit, show both and ask the buyer a clarification question. Until the buyer answers, plan for the stricter limit.", P],
  ["Addenda override the original", "The latest addendum replaces the earlier text. Answers approved against a changed requirement need a new review.", P],
  ["Time zones", "Store the submission deadline in the buyer's time zone and show Dhaka time beside it. Plan to upload to the portal at least one working day early.", P],
  ["Naming past clients", "Before reusing an old answer, check that the previous client's name has been removed. A wrong client name tells reviewers the answer was copied.", P],
  ["Writing scored answers", "Answer the scored question first, then give proof: the project, the year and the result. Use the buyer's words for headings.", S],
  ["Presenting a team and CVs", "Name the project manager and lead engineer, state years of experience and link each CV to a comparable project.", S],
  ["Describing support plans", "State response times for critical faults, support hours with the time zone, and the support term in months.", S],
  ["Data protection training", "Describe who was trained, the date and the topic, and attach training records. Without records, treat data protection training as a gap for HR.", S],
  ["দরপত্রের বাধ্যতামূলক শর্ত", "অবশ্যই, বাধ্যতামূলক এবং বাতিল শব্দগুলো বাধ্যতামূলক শর্ত বোঝায়। প্রতিটি শর্তের সঙ্গে প্রমাণ সংযুক্ত করুন।", P],
];
await Promise.all(kb.map(([title, body, source]) =>
  sql`insert into kb_documents (workspace_id, title, body, source, language) values (${DEMO}, ${title}, ${body}, ${source}, ${/[ঀ-৿]/.test(title) ? "bn" : "en"}) on conflict (workspace_id, title) do update set body = excluded.body, source = excluded.source`));

const secret = "Isolation test RFP. The Bidder must never see this text from another workspace.";
// Checked first: a conflicting insert would still use up the Free plan counter.
if (!(await sql`select 1 from rfps where workspace_id = ${OTHER}`).length) await sql`insert into rfps (workspace_id, title, body, content_hash) values (${OTHER}, 'Private RFP of another workspace', ${secret}, ${createHash("sha256").update(secret).digest("hex")}) on conflict do nothing`;
const [{ n }] = await sql`select count(*)::int n from audit_logs where workspace_id = ${DEMO}`;
if (!n) await sql`select append_audit(${DEMO}, 'system', 'workspace.seeded', 'demo workspace')`;
for (const t of ["workspaces", "profiles", "evidence_items", "kb_documents", "rfps", "audit_logs"]) console.log(t, (await sql`select count(*)::int n from ${sql(t)}`)[0].n);
await sql.end();
