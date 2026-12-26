import type { Metadata } from "next";
import Link from "next/link";
import results from "@/lib/verify-results.json";
export const metadata: Metadata = { title: "Features" };
const F: [string, string, string, string][] = [
  ["F1", "RFP intake", "Paste text, upload a .txt file or load a sample. The buyer, deadline and time zone are detected at once.", "/app?try=intake"],
  ["F2", "Compliance matrix", "Every requirement with its type, disqualifier flag, confidence and exact source quote. Selecting a row highlights the sentence in the RFP.", "/app?try=matrix"],
  ["F3", "Grounded drafting", "One answer per requirement with cited evidence. Missing proof becomes a visible gap.", "/app?try=draft"],
  ["F4", "Critic check", "A second agent looks for unsupported claims, wrong client names and unmet instructions, and shows what was corrected.", "/app?try=critic"],
  ["F5", "Human approval and collaboration", "Assign an owner, comment, then approve, edit or reject. Nothing enters the proposal without approval.", "/app?try=approve"],
  ["F6", "Answer memory", "An approved edit comes back on the next similar requirement, labelled “From your approved answers”.", "/app?try=memory"],
  ["F7", "Readiness and automation", "A 0-100 score with its formula, tasks planned back from the deadline, and an export of the approved proposal and matrix.", "/app?try=readiness"],
  ["F8", "Admin and tamper-evident audit", "Cases, review queue, AI usage, cost and knowledge base, plus an audit chain that anyone can verify.", "/admin"],
];
export default function Page() {
  const claims = results.claims as Record<string, { pass: boolean; detail: string }>;
  return (
    <div className="space-y-6">
      <h1 className="text-3xl">Features</h1>
      <p className="max-w-3xl">Each claim has a direct link that works without an account. The status is the last automated check against this website{results.ran_at ? `, run on ${new Date(results.ran_at).toLocaleString("en-GB", { timeZone: "Asia/Dhaka" })} Dhaka time` : ""}.</p>
      <ul className="space-y-4">
        {F.map(([id, name, what, to]) => { const r = claims[id]; return (
          <li key={id} className="card grid gap-3 sm:grid-cols-[1fr_auto] sm:items-center">
            <div><h2 className="text-xl">{id}. {name}</h2><p>{what}</p><p className="mt-2 text-sm">{r ? <><span className={r.pass ? "tag-ok" : "tag"}>{r.pass ? "Passed" : "Not working in this build"}</span> {r.detail}</> : <span className="tag">Not tested yet</span>}</p></div>
            <Link className="btn" prefetch={false} href={to} aria-label={`Try ${name}`}>Try it</Link>
          </li>); })}
      </ul>
    </div>
  );
}
