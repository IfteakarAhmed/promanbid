import type { Metadata } from "next";
import Link from "next/link";
import { Deck, Slide } from "@/components/Deck";

export const metadata: Metadata = { title: "Presentation" };
const list = "list-disc space-y-3 pl-6";

export default function Page() {
  return (
    <Deck label="PromanBid presentation">
      <Slide first title="PromanBid: every answer traced to proof">
        <p>For small software firms and NGOs that answer long RFPs without a bid team. &ldquo;Proman&rdquo; is Bangla for proof.</p>
        <p className="text-base text-muted">Use the arrow keys, swipe, or the buttons below.</p>
      </Slide>
      <Slide title="One missed line can lose the bid">
        <ul className={list}>
          <li>The proposal lead is usually a project manager too.</li>
          <li>They copy &ldquo;shall&rdquo; and &ldquo;must&rdquo; sentences into Excel and chase proof on WhatsApp.</li>
          <li>A certificate rule hidden in an annex can reject the bid before anyone reads its quality.</li>
        </ul>
      </Slide>
      <Slide title="The matrix comes first, then the writing">
        <ol className="list-decimal space-y-3 pl-6">
          <li>Paste the RFP. Obligation words light up at once.</li>
          <li>Each requirement keeps its type, exact source sentence and location.</li>
          <li>Evidence is matched and checked against the deadline.</li>
          <li>Drafts cite proof or show a gap. A person approves each one.</li>
        </ol>
      </Slide>
      <Slide title="The sample hides a disqualifier in Annex C">
        <div className="rounded-md border-2 border-danger bg-danger-soft p-4">
          <p className="font-bold text-danger">This would disqualify you</p>
          <p>Annex C asks for an ISO/IEC 27001 certificate that is valid on the submission deadline. The sample company&rsquo;s certificate expires on 15 February 2027. The deadline is 26 February 2027.</p>
        </div>
        <Link href="/app?try=sample" prefetch={false} className="btn">Try the sample RFP</Link>
      </Slide>
      <Slide title="Three agents, with code between them">
        <ul className={list}>
          <li><strong>Requirement agent</strong> reads the RFP and annexes.</li>
          <li><strong>Proposal agent</strong> drafts from matched evidence only.</li>
          <li><strong>Critic agent</strong> looks for unsupported claims and wrong client names.</li>
          <li>Code checks quotes, evidence, expiry dates and readiness. At most four model responses per case.</li>
        </ul>
      </Slide>
      <Slide title="People keep the decisions">
        <ul className={list}>
          <li>Nothing enters the proposal without approval.</li>
          <li>Readiness stays at 49 or below while a disqualifier is open.</li>
          <li>When an addendum changes a requirement, its approved answer opens again.</li>
          <li>PromanBid never submits a bid.</li>
        </ul>
      </Slide>
      <Slide title="You can check what happened">
        <ul className={list}>
          <li>Each audit entry stores the hash of the one before it. Anyone can <Link className="underline" href="/audit" prefetch={false}>verify the demo chain</Link>.</li>
          <li>Database policies keep workspaces apart.</li>
          <li>The console shows tokens, cost and the edit rate for each prompt version.</li>
          <li><Link className="underline" href="/features" prefetch={false}>Eight feature claims</Link> each have a link to try and a recorded test result.</li>
        </ul>
      </Slide>
      <Slide title="Next: one firm, 14 days">
        <p>We want to run a supervised pilot with one 25-person software firm in Dhaka. The old Excel process keeps running beside it.</p>
        <p>The test is simple: how many minutes pass from receiving the RFP to a reviewed matrix, compared with the firm&rsquo;s own baseline?</p>
        <Link href="/docs" prefetch={false} className="btn-quiet">Read the pilot plan</Link>
      </Slide>
    </Deck>
  );
}
