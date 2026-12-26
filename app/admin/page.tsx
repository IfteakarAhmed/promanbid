import type { Metadata } from "next";
import Link from "next/link";
import { KbForm, MarginTable } from "@/components/AdminTools";
import { costOf, LIMITS, priceOf } from "@/lib/pricing";
import { check, getActor, publicDemoActor } from "@/lib/server";
import { runs, summarise } from "@/lib/stats";
export const metadata: Metadata = { title: "Admin console" };
export const dynamic = "force-dynamic";
const usd = (n: number) => `USD ${n.toFixed(4)}`;
const th = "p-2 text-left", td = "p-2 align-top";

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  const { q, page } = await searchParams;
  const p = Math.max(0, Number(page) || 0);
  const a = (await getActor()) ?? (await publicDemoActor());
  const db = a.db, ws = a.workspace;
  const term = (q ?? "").replace(/[^\p{L}\p{M}\p{N} ]/gu, " ").trim().slice(0, 80);
  let kbq = db.from("kb_documents").select("id, title, body, source, version").eq("workspace_id", ws).order("title").limit(30);
  if (term) kbq = kbq.textSearch("search", term, { type: "websearch", config: "english" });
  let queue = db.from("answers").select("id, draft, rfp_id, requirements(ref, text, disqualifier), rfps!inner(title, visitor_id)").eq("workspace_id", ws).eq("status", "needs_review").limit(20);
  if (a.demo) queue = queue.eq("rfps.visitor_id", a.visitor || "none");
  const [cases, all, kb, queued, answers, examples] = await Promise.all([
    db.from("rfps").select("id, title, visitor_id, sample_key, status, decision, created_at", { count: "exact" }).eq("workspace_id", ws).order("created_at", { ascending: false }).range(p * 10, p * 10 + 9),
    runs(a), kbq, queue,
    db.from("answers").select("prompt_version, edited").eq("workspace_id", ws).eq("status", "approved").limit(1000),
    db.from("memories").select("id", { count: "exact", head: true }).eq("workspace_id", ws),
  ]);
  const sum = summarise(all);
  const agents = [...new Set(all.map((r) => r.agent))].map((name) => { const r = all.filter((x) => x.agent === name), live = r.filter((x) => x.tokens_out > 0); return { name, calls: live.length, cached: r.filter((x) => x.status === "cached").length, bad: r.filter((x) => ["error", "malformed", "blocked"].includes(x.status)).length, tin: live.reduce((n, x) => n + x.tokens_in, 0), tout: live.reduce((n, x) => n + x.tokens_out, 0), ms: live.length ? live.reduce((n, x) => n + x.latency_ms, 0) / live.length : 0, cost: live.reduce((n, x) => n + Number(x.cost_usd), 0) }; });
  const versions = [...new Set(check(answers).map((x) => x.prompt_version ?? "unknown"))].map((v) => { const r = check(answers).filter((x) => (x.prompt_version ?? "unknown") === v); return { v, n: r.length, e: r.filter((x) => x.edited).length }; });
  const models = [...new Set(all.map((r) => r.model).filter((m): m is string => !!m && m !== "approved answers only"))];
  const queueRows = check(queued) as unknown as { id: string; draft: string; rfp_id: string; requirements: { ref: string; text: string; disqualifier: boolean }; rfps: { title: string } }[];
  return (
    <div className="space-y-8">
      <div><h1 className="text-3xl">Admin console</h1><p className="mt-2 max-w-3xl">{a.demo ? "Live figures of the demo workspace. " : "Your workspace. "}{a.role === "admin" ? "You are signed in as an admin." : <>You are looking at a read-only view. <Link className="underline" href="/demo-admin">Enter as the demo admin</Link>.</>} <Link className="underline" href="/audit">Open the audit log</Link>.</p></div>
      <dl className="grid gap-3 sm:grid-cols-4">{[["Cases", String(cases.count ?? 0)], ["Cost per RFP", sum.cases ? usd(sum.avgCostUsd) : "No live run yet"], ["AI cost, recent runs", usd(all.reduce((n, r) => n + Number(r.cost_usd), 0))], ["Saved corrections", String(examples.count ?? 0)]].map(([k, v]) => <div key={k} className="card"><dt className="text-sm text-muted">{k}</dt><dd className="font-serif text-2xl font-bold">{v}</dd></div>)}</dl>

      <section className="card"><h2 className="text-xl">Review queue</h2>
        {queueRows.length ? <ul className="mt-2 divide-y divide-line">{queueRows.map((x) => <li key={x.id} className="py-3"><p><strong>{x.requirements.ref}</strong> {x.requirements.disqualifier && <span className="tag-danger">Disqualifier</span>} {x.requirements.text}</p><p className="line-clamp-2 text-sm text-muted">{x.draft}</p><Link className="underline" prefetch={false} href={`/app?case=${x.rfp_id}`}>Open {x.rfps.title}</Link></li>)}</ul> : <p className="mt-2">Nothing is waiting for you. Answers with low confidence, a failed check or a changed requirement appear here. <Link className="underline" prefetch={false} href="/app?try=sample">Load the sample RFP</Link></p>}</section>

      <section className="card"><h2 className="text-xl">Cases</h2>
        <div className="overflow-x-auto"><table className="mt-2 w-full min-w-[36rem] text-sm"><thead><tr className="border-b-2 border-line"><th className={th}>Case</th><th className={th}>Title</th><th className={th}>Status</th><th className={th}>Decision</th><th className={th}>Received (UTC)</th></tr></thead><tbody>{check(cases).map((c) => { const mine = !a.demo || (a.visitor && c.visitor_id === a.visitor); return <tr key={c.id} className="border-b border-line"><td className={`${td} font-mono`}>{c.id.slice(0, 8)}</td><td className={td}>{mine ? <Link className="underline" prefetch={false} href={`/app?case=${c.id}`}>{c.title}</Link> : c.sample_key ? "Built-in sample" : "Another visitor's RFP (hidden)"}</td><td className={td}>{c.status}</td><td className={td}>{c.decision?.replace("_", "-") ?? "Open"}</td><td className={td}>{c.created_at.slice(0, 16).replace("T", " ")}</td></tr>; })}</tbody></table></div>
        <div className="mt-3 flex gap-2">{p > 0 && <Link className="btn-quiet" href={`/admin?page=${p - 1}`}>Newer</Link>}{(cases.count ?? 0) > (p + 1) * 10 && <Link className="btn-quiet" href={`/admin?page=${p + 1}`}>Older</Link>}</div></section>

      <section className="card"><h2 className="text-xl">AI usage and cost</h2>
        {agents.length ? <div className="overflow-x-auto"><table className="mt-2 w-full min-w-[42rem] text-sm"><thead><tr className="border-b-2 border-line">{["Agent", "Live calls", "From cache", "Failed", "Tokens in", "Tokens out", "Average time", "Cost"].map((x) => <th key={x} className={th}>{x}</th>)}</tr></thead><tbody>{agents.map((g) => <tr key={g.name} className="border-b border-line"><td className={td}>{g.name}</td><td className={td}>{g.calls}</td><td className={td}>{g.cached}</td><td className={td}>{g.bad}</td><td className={td}>{g.tin.toLocaleString("en-US")}</td><td className={td}>{g.tout.toLocaleString("en-US")}</td><td className={td}>{(g.ms / 1000).toFixed(1)} s</td><td className={td}>{usd(g.cost)}</td></tr>)}</tbody></table></div> : <p>No AI run yet.</p>}
        <p className="mt-3 text-sm text-muted">Cost per RFP = sum over calls of (input tokens x input price + output tokens x output price), averaged over {sum.cases} cases that called a model. Cached stages are not counted. Daily spend cap: USD {LIMITS.dailySpendUsd}. The last 1,000 runs are shown.</p>
        <ul className="mt-2 list-disc pl-5 text-sm text-muted">{models.map((m) => <li key={m}>{m}: USD {priceOf(m).in} in, {priceOf(m).out} out. {priceOf(m).source} Example: 10,000 in and 2,000 out costs {usd(costOf(m, 10000, 2000))}.</li>)}</ul></section>

      <section className="card"><h2 className="text-xl">Edit rate by prompt version</h2>{versions.length ? <ul className="mt-2 list-disc pl-5">{versions.map((v) => <li key={v.v}>{v.v}: people edited {v.e} of {v.n} approved answers ({Math.round((v.e / v.n) * 100)}%)</li>)}</ul> : <p className="mt-2">No approved answers yet.</p>}<p className="mt-2 text-sm text-muted">Every edit keeps the text before and after as a labelled example for the next prompt version.</p></section>
      <section className="card"><h2 className="mb-3 text-xl">Plans and unit economics</h2><MarginTable cost={sum.avgCostUsd} /></section>
      <section className="card"><h2 className="text-xl">Knowledge base</h2>
        <form className="mt-3 flex flex-wrap items-end gap-2" action="/admin"><label className="block text-sm font-semibold">Search<input name="q" defaultValue={term} className="field mt-1" /></label><button className="btn-quiet">Search</button>{term && <Link className="btn-quiet" href="/admin">Show all</Link>}</form>
        {check(kb).length ? <ul className="mt-3 space-y-2">{check(kb).map((k) => <li key={k.id}><details><summary className="cursor-pointer py-1.5 font-semibold">{k.title}</summary><p>{k.body}</p><p className="text-sm text-muted">Source: {k.source}. Version {k.version}.</p></details></li>)}</ul> : <p className="mt-3">Nothing matches that search.</p>}
        {!a.demo && a.role === "admin" ? <div className="mt-4 border-t border-line pt-4"><KbForm /></div> : a.demo && <p className="mt-3 text-sm text-muted">The demo knowledge base is read-only, so one visitor cannot change it for the next.</p>}</section>
    </div>
  );
}
