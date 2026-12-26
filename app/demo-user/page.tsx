import type { Metadata } from "next";
import { EnterDemo } from "@/components/EnterDemo";
export const metadata: Metadata = { title: "Try as a proposal lead" };
const path = [
  ["See the disqualifier", "The sample RFP loads by itself. A red banner points to a rule in Annex C and to the certificate that expires too early."],
  ["Review the matrix", "Select a row to see its exact sentence. Press “Mark all verified rows reviewed” to stop the clock."],
  ["Approve one answer", "Open Answers, read the cited evidence and press Approve. The readiness score changes."],
  ["Fix the disqualifier", "Press “Add proof” on R12, fill in the fictional certificate and approve the answer."],
  ["Export", "Open “Decision and export”. Only approved answers are in the document."],
];
export default function Page() {
  return (
    <div className="max-w-3xl space-y-6">
      <h1 className="text-3xl">Try PromanBid as a proposal lead</h1>
      <p>You enter as Nusrat Karim of Meghna Soft Ltd, a fictional software firm. No sign-up is needed. The session lasts two hours and only you can see your cases.</p>
      <EnterDemo role="user" to="/app?try=sample" label="Enter as a user" />
      <h2 className="text-xl">A 60-second path</h2>
      <ol className="space-y-3">{path.map(([t, d], i) => <li key={t} className="card"><strong>{i + 1}. {t}.</strong> {d}</li>)}</ol>
    </div>
  );
}
