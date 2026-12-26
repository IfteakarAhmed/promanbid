import Link from "next/link";

const steps = [
  ["Paste the RFP", "Obligation words light up at once, before any AI runs."],
  ["Read the matrix", "Each requirement keeps its exact source sentence, and disqualifiers come first."],
  ["Check the drafts", "Answers cite your evidence. Missing proof becomes a visible gap with an owner."],
  ["Approve and export", "Only answers a person approved enter the proposal. PromanBid never submits a bid."],
];

export default function Home() {
  return (
    <div className="space-y-14">
      <section className="grid items-center gap-8 pt-4 md:grid-cols-[1.15fr_1fr]">
        <div className="space-y-5">
          <h1 className="text-4xl sm:text-5xl">Find the one line that would reject your bid</h1>
          <p className="max-w-xl text-lg">PromanBid turns a long RFP into a checked compliance matrix and a proposal in which every claim is backed by proof. It is built for small software firms and NGOs where the proposal lead has another full-time job.</p>
          <Link href="/app?try=sample" prefetch={false} className="btn text-lg">Try a sample RFP</Link>
          <p className="text-sm text-muted">No sign-up. The demo company and buyers are fictional.</p>
        </div>
        <figure className="card space-y-3">
          <p className="border-l-4 border-line pl-3 font-serif">&ldquo;The Bidder <mark className="ob">must</mark> hold an ISO/IEC 27001 certificate that is valid on the submission deadline. <mark className="ob">Failure</mark> to provide it will result in rejection&hellip;&rdquo;</p>
          <p className="text-sm text-muted">Sample RFP, Annex C</p>
          <div className="rounded-md border-2 border-danger bg-danger-soft p-3">
            <p className="font-bold text-danger">This would disqualify you</p>
            <p>Your ISO/IEC 27001 certificate expires on 15 February 2027, before the deadline on 26 February 2027.</p>
          </div>
          <figcaption className="text-sm text-muted">From the sample case. The rule is only in an annex.</figcaption>
        </figure>
      </section>
      <section className="space-y-4">
        <h2 className="text-2xl">The night-before check, done on day one</h2>
        <p className="max-w-3xl">One expired certificate or one form hidden in an annex gets a bid rejected before anyone reads its quality. Teams copy &ldquo;shall&rdquo; and &ldquo;must&rdquo; sentences into Excel, chase proof on WhatsApp and paste from old proposals. Afterwards nobody can show which requirement was covered by what.</p>
        <ol className="grid gap-4 sm:grid-cols-2">
          {steps.map(([t, d], i) => <li key={t} className="card"><h3 className="text-lg">{i + 1}. {t}</h3><p className="mt-1 text-muted">{d}</p></li>)}
        </ol>
      </section>
    </div>
  );
}
