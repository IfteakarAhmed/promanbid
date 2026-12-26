import type { Metadata } from "next";
import { EnterDemo } from "@/components/EnterDemo";
export const metadata: Metadata = { title: "Try as an admin" };
const path = [
  ["Open the console", "See cases, AI runs with their tokens, time and cost, and how often people edit each prompt version."],
  ["Work the review queue", "Load the sample RFP in the workspace first. Answers that need a person then appear in the queue."],
  ["Check the money", "Change the RFPs used per month and see the gross margin of each plan."],
  ["Verify the audit chain", "Open Audit and press “Verify chain”. Every entry is hashed again by the database."],
];
export default function Page() {
  return (
    <div className="max-w-3xl space-y-6">
      <h1 className="text-3xl">Try PromanBid as an admin</h1>
      <p>You enter as Shirin Akter, who runs the fictional firm Meghna Soft Ltd. Other visitors&rsquo; pasted text stays hidden from you.</p>
      <EnterDemo role="admin" to="/admin" label="Enter as an admin" />
      <h2 className="text-xl">Guided path</h2>
      <ol className="space-y-3">{path.map(([t, d], i) => <li key={t} className="card"><strong>{i + 1}. {t}.</strong> {d}</li>)}</ol>
    </div>
  );
}
