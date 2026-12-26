import type { Metadata } from "next";
import Link from "next/link";
import { Deck, Slide } from "@/components/Deck";
import { PitchCalc } from "@/components/PitchCalc";
import { PLANS } from "@/lib/pricing";
import { costSummary } from "@/lib/stats";

export const metadata: Metadata = { title: "Pitch deck" };
export const dynamic = "force-dynamic";
const list = "list-disc space-y-3 pl-6";

export default async function Page() {
  const cost = await costSummary();
  return (
    <Deck label="PromanBid pitch deck">
      <Slide first title="PromanBid: one missed line can reject a whole bid">
        <p><strong>Problem.</strong> Small firms check long RFPs by hand. An expired certificate or a form hidden in an annex can waste weeks of staff time.</p>
        <p>Afterwards, nobody can show which requirement was covered by what.</p>
      </Slide>
      <Slide title="User: the project manager who also writes bids">
        <p>They work at a software firm or NGO with 10 to 80 people. They read RFPs on a laptop, chase colleagues by phone, think in Bangla and submit in English.</p>
        <p>The managing director or programme head pays, because they carry the cost of a rejected bid.</p>
      </Slide>
      <Slide title="Solution: tie each answer to a requirement and to proof">
        <ul className={list}>
          <li>A compliance matrix with the exact source sentence for every row.</li>
          <li>Drafts that cite the firm&rsquo;s evidence, or show what is missing and who has to supply it.</li>
          <li>Human approval, a readiness score and an export with approved answers only.</li>
        </ul>
      </Slide>
      <Slide title="Demo: find the rule in Annex C">
        <p>The fictional sample company has the certificate the buyer wants, but it expires 11 days before the deadline. PromanBid quotes the annex sentence and names the certificate.</p>
        <Link href="/app?try=sample" prefetch={false} className="btn">Run the sample</Link>
      </Slide>
      <Slide title="AI: models suggest, code checks, people decide">
        <ul className={list}>
          <li>Three agents extract, draft and criticise, with one repair at most.</li>
          <li>Code verifies every quote and evidence code, and compares expiry dates with the deadline.</li>
          <li>Approved edits become reusable answers inside that workspace. They also show where a prompt needs work.</li>
        </ul>
      </Slide>
      <Slide title="Market: count firms, then tenders">
        <p className="card font-semibold">Yearly market = firms that bid x share that would pay x monthly price x 12</p>
        <p>Example, every input an Assumption: 1,000 firms x 10% x BDT {PLANS.pro.bdt.toLocaleString("en-US")} x 12 = BDT {(1000 * 0.1 * PLANS.pro.bdt * 12).toLocaleString("en-US")} a year.</p>
        <p>We start with software firms and NGOs in Dhaka. Bid consultants and construction suppliers come next, then small contractors and nonprofits in South Asia, the UK and the US.</p>
      </Slide>
      <Slide title="Pricing: less than the cost of one wasted bid">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[30rem] text-left text-base sm:text-lg">
            <thead><tr className="border-b border-line"><th scope="col" className="py-2 pr-3">Plan</th><th scope="col" className="pr-3">Per month</th><th scope="col" className="pr-3">RFPs</th><th scope="col">Users</th></tr></thead>
            <tbody>{Object.values(PLANS).map((p) => <tr key={p.name} className="border-b border-line"><th scope="row" className="py-2 pr-3">{p.name}</th><td className="pr-3">BDT {p.bdt.toLocaleString("en-US")}</td><td className="pr-3">{p.rfps}</td><td>{p.users}</td></tr>)}</tbody>
          </table>
        </div>
        <p className="text-base">All prices, and the claim in this title, are an Assumption until the pilot tests them.</p>
      </Slide>
      <Slide title="Unit economics from logged use"><PitchCalc cost={cost} /></Slide>
      <Slide title="Go-to-market: start with a tender they are already answering">
        <ol className="list-decimal space-y-3 pl-6">
          <li>Founder-led demos for software firms and NGOs in Dhaka, using their current public tender.</li>
          <li>A 14-day pilot beside their Excel checklist, judged against their own baseline.</li>
          <li>Bid consultants, because each one serves several firms.</li>
        </ol>
        <p>Each approved answer and evidence item makes that customer&rsquo;s next bid faster.</p>
      </Slide>
      <Slide title="Ask: introduce us to one firm with a live tender">
        <p>We need a 25-person software firm in Dhaka for a 14-day pilot, with a managing director who will make the go or no-go decision at the end.</p>
        <p>We have no customers yet. The pilot will show whether the time saved is real and whether the price holds.</p>
        <Link href="/docs" prefetch={false} className="btn-quiet">See the pilot plan</Link>
      </Slide>
    </Deck>
  );
}
