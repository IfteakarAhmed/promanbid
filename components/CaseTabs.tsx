"use client";
import { useEffect, useRef, useState } from "react";
import { api } from "./api";
import { GAP } from "@/lib/readiness";
import { findQuote, scanWords } from "@/lib/text";
import type { T } from "@/lib/i18n";
import type { Answer, CaseData, Critic } from "@/lib/types";

type Props = { data: CaseData; t: T; act: (path: string, body: unknown) => Promise<boolean>; selected: string | null; pick: (id: string, show?: boolean) => void };

export function SourceText({ data, t, selected }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const body = data.rfp.body;
  const req = data.requirements.find((r) => r.id === selected);
  const span = req ? findQuote(body, req.source_quote) : null;
  useEffect(() => {
    const el = box.current, m = el?.querySelector<HTMLElement>("mark.src");
    if (el && m) el.scrollTo({ top: m.offsetTop - el.clientHeight / 3, behavior: "smooth" });
  }, [selected]);
  const cuts = scanWords(body).filter((w) => !span || w.end <= span.start || w.start >= span.end).map((w) => ({ start: w.start, end: w.end, cls: "ob" }));
  if (span) cuts.push({ ...span, cls: "src" });
  cuts.sort((a, b) => a.start - b.start);
  const out: React.ReactNode[] = [];
  let at = 0;
  for (const c of cuts) { out.push(body.slice(at, c.start), <mark key={c.start} className={c.cls}>{body.slice(c.start, c.end)}</mark>); at = c.end; }
  out.push(body.slice(at));
  return (
    <section className="card !p-0">
      <h2 className="border-b border-line p-3 text-lg">{t.source}</h2>
      {req && !span && <p className="border-b border-line p-3 text-sm">{req.source === "RFP" ? "This sentence was not found word for word in the RFP. Check it by hand." : `This text comes from ${req.source}: “${req.source_quote}”`}</p>}
      <div ref={box} tabIndex={0} aria-label={t.source} className="relative max-h-[70vh] overflow-y-auto p-4 font-serif text-[0.95rem] break-words whitespace-pre-wrap">{out}</div>
      {data.addenda.map((a) => <details key={a.id} className="border-t border-line p-3"><summary className="cursor-pointer font-semibold">Addendum {a.number}</summary><p className="mt-2 font-serif text-sm whitespace-pre-wrap">{a.body}</p></details>)}
    </section>
  );
}

export function Matrix(props: Props) {
  const { data, t, act, selected, pick } = props;
  const { rfp, requirements } = data;
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const go = async (path: string, body: unknown) => { setBusy(true); await act(`/api/rfps/${rfp.id}/${path}`, body); setBusy(false); };
  if (!requirements.length) return <div className="space-y-4"><p className="card" aria-live="polite">The words that signal an obligation are already marked in the text. The AI is now sorting them into a matrix.</p><div className="lg:hidden"><SourceText {...props} /></div></div>;
  const sorted = [...requirements].sort((a, b) => Number(b.disqualifier) - Number(a.disqualifier) || a.position - b.position);
  const left = requirements.filter((r) => !r.reviewed_at).length;
  const changes = data.addenda.flatMap((a) => a.changes.map((c) => ({ ...c, n: a.number })));
  return (
    <div className="space-y-4">
      {changes.length > 0 && <section className="card"><h3 className="text-lg">Changed by addendum</h3><ul className="mt-2 space-y-2">{changes.map((c, i) => <li key={i}><strong>{c.ref}</strong>: {c.before && <del className="text-muted">{c.before}</del>} {c.after}</li>)}</ul></section>}
      {(rfp.notes.conflicts ?? []).map((c, i) => <section key={i} className="card border-l-4 border-l-ink"><h3 className="text-lg">{t.conflicts}</h3><p>{c.summary}</p><ul className="mt-2 list-disc pl-5 text-sm">{c.items.map((x, j) => <li key={j}>{x.location}: &ldquo;{x.quote}&rdquo;</li>)}</ul><p className="mt-2"><strong>{t.clarification}:</strong> {c.question}</p></section>)}
      <div className="flex flex-wrap items-center gap-3">{left > 0 ? <><button className="btn-quiet" disabled={busy} onClick={() => go("review", { verified_rows: true })}>{t.reviewAll}</button><span className="text-sm text-muted">{left} of {requirements.length} rows left to review</span></> : <span className="tag-ok">{t.reviewed}: {requirements.length}/{requirements.length}</span>}</div>
      <ul className="space-y-3">
        {sorted.map((r) => (
          <li key={r.id} className={`card ${selected === r.id ? "!border-accent bg-accent-soft" : ""}`}>
            <button className="block w-full cursor-pointer text-left" aria-pressed={selected === r.id} onClick={() => pick(r.id)}>
              <span className="flex flex-wrap items-center gap-2"><strong>{r.ref}</strong><span className="tag">{r.type}{r.weight ? `, ${r.weight} points` : ""}</span>{r.disqualifier && <span className="tag-danger">Disqualifier</span>}{!r.verified && <span className="tag">{t.unverified}</span>}{r.source !== "RFP" && <span className="tag">{r.source}</span>}{r.conflicts_with.length > 0 && <span className="tag">Conflicts with {r.conflicts_with.join(", ")}</span>}</span>
              <span className="mt-2 block font-semibold">{r.text}</span>
              <span className="mt-1 block font-serif text-[0.95rem]">&ldquo;{r.source_quote}&rdquo;</span>
              <span className="mt-1 block text-sm text-muted">{r.location ?? "Location not found"}. Confidence {Math.round(r.confidence * 100)}%</span>
            </button>
            <div className="mt-2 flex flex-wrap gap-2"><button className="btn-quiet lg:hidden" onClick={() => pick(r.id, true)}>{t.showSource}</button>{r.reviewed_at ? <span className="tag-ok self-center">{t.reviewed}</span> : <button className="btn-quiet" disabled={busy} onClick={() => go("review", { requirement_id: r.id })}>{t.review}</button>}</div>
          </li>
        ))}
      </ul>
      <section className="card"><h3 className="text-lg">{t.missed}</h3>{rfp.notes.missed?.length ? <ul className="mt-2 list-disc space-y-1 pl-5">{rfp.notes.missed.map((m) => <li key={m}>{m}</li>)}</ul> : <p className="text-muted">Every sentence with an obligation word is covered by a row above.</p>}</section>
      {rfp.status === "ready" && <section className="card space-y-3"><h3 className="text-lg">{t.addendum}</h3>
        {rfp.sample_key === "sample" && !data.addenda.length && <button className="btn-quiet" disabled={busy} onClick={() => go("addendum", { sample: true })}>{t.sampleAddendum}</button>}
        <label className="block" htmlFor="addendum">Addendum text</label><textarea id="addendum" className="field min-h-24" maxLength={20000} value={text} onChange={(e) => setText(e.target.value)} />
        <button className="btn-quiet" disabled={busy || text.trim().length < 20} onClick={async () => { await go("addendum", { text }); setText(""); }}>{t.apply}</button></section>}
    </div>
  );
}

function Draft({ text }: { text: string }) {
  return <p className="whitespace-pre-wrap">{text.split(/(\[GAP\b[^\]]*\])/).map((p, i) => (GAP.test(p) ? <strong key={i} className="rounded border border-ink bg-[#f3e2a6] px-1">{p}</strong> : p))}</p>;
}
function CriticNote({ c }: { c: Critic }) {
  return (
    <div className="mt-3 border-t border-line pt-2 text-sm">
      <p><strong>{c.pass ? (c.repaired ? "Critic found a problem and it was corrected" : "Critic passed") : "Critic failed"}</strong> ({c.checked_by}). {c.reason}{c.offending_phrase && <> Phrase: &ldquo;{c.offending_phrase}&rdquo;</>}</p>
      {c.before && <details><summary className="cursor-pointer py-2 underline">See the draft before the correction</summary><p className="border-l-4 border-line pl-3">{c.before}</p></details>}
    </div>
  );
}

export function Answers({ data, t, act, selected, pick }: Props) {
  if (!data.answers.length) return <p className="card" aria-live="polite">Drafts appear here after the matrix is ready.</p>;
  const rows = data.requirements.flatMap((r) => { const a = data.answers.find((x) => x.requirement_id === r.id); return a ? [{ r, a }] : []; }).sort((p, q) => Number(q.r.disqualifier) - Number(p.r.disqualifier) || p.r.position - q.r.position);
  return <div className="space-y-4"><p className="text-sm">{t.ai}</p>{rows.map(({ r, a }) => <AnswerCard key={a.id} {...{ data, t, act, selected, pick, a }} r={r} />)}</div>;
}
function AnswerCard({ data, t, act, pick, a, r }: Props & { a: Answer; r: CaseData["requirements"][number] }) {
  const [mode, setMode] = useState<"view" | "edit" | "proof">("view");
  const [draft, setDraft] = useState(a.draft);
  const [verdict, setVerdict] = useState<Critic | null>(null);
  const [note, setNote] = useState("");
  const [proof, setProof] = useState({ title: "", issuer: "", expires_on: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const url = `/api/answers/${a.id}`;
  const go = async (body: unknown) => { setBusy(true); const ok = await act(url, body); setBusy(false); if (ok) { setMode("view"); setVerdict(null); } return ok; };
  const gap = GAP.test(a.draft), ready = data.rfp.status === "ready";
  const comments = data.comments.filter((c) => c.answer_id === a.id);
  const cited = data.evidence.filter((e) => a.evidence_ids.includes(e.code));
  return (
    <article className="card" aria-label={`${r.ref} ${r.text}`}>
      <div className="flex flex-wrap items-center gap-2"><strong>{r.ref}</strong><span className="tag">{r.type}</span>{r.disqualifier && <span className="tag-danger">Disqualifier</span>}<span className={a.status === "approved" ? "tag-ok" : "tag"}>{t[a.status]}</span>{a.from_memory && <span className="tag-ok">{t.memory}</span>}</div>
      <button className="mt-2 cursor-pointer text-left font-semibold underline decoration-line underline-offset-4" onClick={() => pick(r.id, true)}>{r.text}</button>
      <div className="mt-3">
        {mode === "edit" ? (
          <div className="space-y-3">
            <label className="block text-sm font-semibold" htmlFor={`d-${a.id}`}>{t.edit}</label>
            <textarea id={`d-${a.id}`} className="field min-h-36" maxLength={4000} value={draft} onChange={(e) => { setDraft(e.target.value); setVerdict(null); }} />
            {verdict && <CriticNote c={verdict} />}{error && <p role="alert">{error}</p>}
            <div className="flex flex-wrap gap-2">
              <button className="btn" disabled={busy || !ready || draft.trim().length < 3} onClick={() => go({ action: "edit", draft })}>{t.saveApprove}</button>
              <button className="btn-quiet" disabled={busy} onClick={async () => { setBusy(true); setError(null); try { const v = await api<{ critic: Critic }>(url, { action: "check", draft }); setVerdict({ ...v.critic, repaired: false, checked_by: "Rule check of your edit" }); } catch (e) { setError((e as Error).message); } setBusy(false); }}>{t.check}</button>
              {data.actor.demo && <button className="btn-quiet" onClick={() => { setDraft(`${a.draft} We also hold a SOC 2 certificate and have 450 engineers.`); setVerdict(null); }}>{t.plant}</button>}
              <button className="btn-quiet" onClick={() => { setMode("view"); setDraft(a.draft); }}>{t.cancel}</button>
            </div>
          </div>
        ) : <Draft text={a.draft} />}
      </div>
      {mode === "proof" && (
        <form className="mt-3 space-y-3 border-t border-line pt-3" onSubmit={(e) => { e.preventDefault(); void go({ action: "proof", proof: { title: proof.title, ...(proof.issuer ? { issuer: proof.issuer } : {}), ...(proof.expires_on ? { expires_on: proof.expires_on } : {}) } }); }}>
          <label className="block text-sm font-semibold">Name of the document<input className="field mt-1" required minLength={3} value={proof.title} onChange={(e) => setProof({ ...proof, title: e.target.value })} /></label>
          <div className="grid gap-3 sm:grid-cols-2"><label className="block text-sm font-semibold">Issued by<input className="field mt-1" value={proof.issuer} onChange={(e) => setProof({ ...proof, issuer: e.target.value })} /></label><label className="block text-sm font-semibold">Valid to (empty if it does not expire)<input type="date" className="field mt-1" value={proof.expires_on} onChange={(e) => setProof({ ...proof, expires_on: e.target.value })} /></label></div>
          <div className="flex flex-wrap gap-2"><button className="btn" disabled={busy}>{t.proof}</button>{data.actor.demo && <button type="button" className="btn-quiet" onClick={() => setProof({ title: cited[0]?.expires_on ? `Renewed ${cited[0].title}` : "Signed records on file", issuer: "Fictional issuer", expires_on: cited[0]?.expires_on ? "2028-12-31" : "" })}>Fill with fictional proof</button>}<button type="button" className="btn-quiet" onClick={() => setMode("view")}>{t.cancel}</button></div>
        </form>
      )}
      <p className="mt-3 text-sm"><strong>{t.evidence}:</strong> {cited.length ? cited.map((e) => `${e.code} ${e.title}${e.expires_on ? ` (valid to ${e.expires_on})` : ""}`).join("; ") : t.noEvidence}</p>
      {a.critic && mode !== "edit" && <CriticNote c={a.critic} />}
      {mode === "view" && <div className="mt-3 flex flex-wrap gap-2">
        {gap && <button className="btn" disabled={!ready} onClick={() => setMode("proof")}>{t.proof}</button>}
        {!gap && a.status !== "approved" && <button className="btn" disabled={busy || !ready} onClick={() => go({ action: "approve" })}>{t.approve}</button>}
        <button className="btn-quiet" disabled={!ready} onClick={() => { setDraft(a.draft); setMode("edit"); }}>{t.edit}</button>
        {a.status !== "rejected" && <button className="btn-quiet" disabled={busy || !ready} onClick={() => go({ action: "reject" })}>{t.reject}</button>}
      </div>}
      <div className="mt-3 grid gap-3 border-t border-line pt-3 sm:grid-cols-2">
        <label className="block text-sm font-semibold">{t.owner}<select className="field mt-1" value={a.owner ?? ""} disabled={busy} onChange={(e) => go({ action: "assign", owner: e.target.value })}><option value="">Nobody yet</option>{(data.team.length ? data.team : [{ name: data.actor.name, role: "You" }]).map((p) => <option key={p.name} value={p.name}>{p.name} ({p.role})</option>)}</select></label>
        <form onSubmit={async (e) => { e.preventDefault(); if (await go({ action: "comment", body: note })) setNote(""); }}><label className="block text-sm font-semibold" htmlFor={`c-${a.id}`}>{t.comment}</label><div className="mt-1 flex gap-2"><input id={`c-${a.id}`} className="field" maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} /><button className="btn-quiet" disabled={busy || !note.trim()}>{t.add}</button></div></form>
      </div>
      {comments.length > 0 && <ul className="mt-2 space-y-1 text-sm">{comments.map((c) => <li key={c.id}><strong>{c.author}:</strong> {c.body}</li>)}</ul>}
    </article>
  );
}

export function Tasks({ data, t, act }: Props) {
  if (!data.tasks.length) return <p className="card">{data.rfp.status === "ready" ? "No gaps. Every answer has its proof." : "Gaps become tasks after the critic has finished."}</p>;
  return <ul className="space-y-3">{data.tasks.map((x) => { const r = data.requirements.find((q) => q.id === x.requirement_id); return <li key={x.id} className="card"><div className="flex flex-wrap items-center gap-2"><strong>{r?.ref}</strong><span className={x.status === "done" ? "tag-ok" : "tag"}>{x.status === "done" ? t.done : "Open"}</span>{r?.disqualifier && <span className="tag-danger">Disqualifier</span>}</div><p className="mt-1 font-semibold">{x.title}</p><p>{x.owner}{x.due_at ? `, due ${new Date(x.due_at).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}` : ", no deadline found"}</p><button className="btn-quiet mt-2" onClick={() => act(`/api/tasks/${x.id}`, { status: x.status === "done" ? "open" : "done" })}>{x.status === "done" ? "Reopen" : "Mark done"}</button></li>; })}</ul>;
}

export function Proposal({ data, t, act, onDelete }: Props & { onDelete: () => void }) {
  const { rfp, readiness: s } = data;
  const [reason, setReason] = useState("");
  const [base, setBase] = useState(rfp.baseline_minutes ? String(rfp.baseline_minutes) : "");
  const [sure, setSure] = useState(false);
  const mins = rfp.matrix_reviewed_at ? Math.max(0.1, (Date.parse(rfp.matrix_reviewed_at) - Date.parse(rfp.created_at)) / 60000) : null;
  const mand = data.requirements.filter((r) => r.type === "Mandatory");
  const proven = mand.filter((r) => data.answers.some((a) => a.requirement_id === r.id && a.status === "approved")).length;
  const ok = data.answers.filter((a) => a.status === "approved" && !GAP.test(a.draft)).length;
  const against = [...s.blockers.map((b) => `${b.ref}: ${b.reason}`), ...(s.openGaps ? [`${s.openGaps} answer(s) still have a gap.`] : []), ...((rfp.notes.conflicts ?? []).map((c) => c.summary))];
  return (
    <div className="space-y-4">
      <section className="card"><h3 className="text-lg">{t.readiness}: {s.score}/100</h3><p className="font-semibold">{s.blockers.length || s.score < 100 ? t.notReady : t.ready}</p><p className="mt-1 text-sm">{s.formula}</p><p className="text-sm">Now: {s.earned} / {s.total} x 100 = {s.raw}{s.capped ? ", capped at 49" : ""}.</p></section>
      <section className="card space-y-3"><h3 className="text-lg">Go or no-go</h3>
        {against.length ? <ul className="list-disc pl-5">{against.map((x) => <li key={x}>{x}</li>)}</ul> : <p>Nothing blocks this bid. Check it against the original RFP before you decide.</p>}
        {rfp.decision ? <p><span className="tag-ok">{rfp.decision === "go" ? "Go" : "No-go"}</span> {rfp.decided_by}: {rfp.decision_reason}</p> : null}
        <label className="block text-sm font-semibold">{t.reason}<input className="field mt-1" maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} /></label>
        <div className="flex flex-wrap gap-2"><button className="btn-quiet" disabled={reason.trim().length < 3} onClick={() => act(`/api/rfps/${rfp.id}/decision`, { decision: "go", reason })}>{t.go}</button><button className="btn-quiet" disabled={reason.trim().length < 3} onClick={() => act(`/api/rfps/${rfp.id}/decision`, { decision: "no_go", reason })}>{t.nogo}</button></div></section>
      <section className="card space-y-3"><h3 className="text-lg">Export</h3><p>{ok} of {data.answers.length} answers are approved. The others are left out.</p><div className="flex flex-wrap gap-2"><a className="btn" href={`/api/rfps/${rfp.id}/export?format=doc`} download>{t.exportDoc}</a><a className="btn-quiet" href={`/api/rfps/${rfp.id}/export?format=csv`} download>{t.exportCsv}</a></div><p className="text-sm">PromanBid never submits a bid. A person uploads it to the buyer.</p></section>
      <section className="card space-y-3"><h3 className="text-lg">Before and after</h3>
        <p>From RFP received to matrix reviewed: <strong>{mins ? `${mins.toFixed(1)} minutes` : "not finished. Review the matrix rows to stop the clock."}</strong></p>
        <p>Mandatory requirements with approved, valid proof: <strong>{proven} of {mand.length}</strong></p>
        <form className="flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); void act(`/api/rfps/${rfp.id}/baseline`, { minutes: Number(base) }); }}><label className="block text-sm font-semibold">{t.baseline}<input type="number" min={1} max={10000} required className="field mt-1" value={base} onChange={(e) => setBase(e.target.value)} /></label><button className="btn-quiet">{t.save}</button></form>
        {mins && rfp.baseline_minutes ? <p>Before: {rfp.baseline_minutes} minutes. Now: {mins.toFixed(1)} minutes. Saved by your own baseline: <strong>{Math.max(0, rfp.baseline_minutes - mins).toFixed(0)} minutes</strong>.</p> : null}</section>
      {sure ? <div className="card"><p>This deletes the RFP, its matrix and its answers. It cannot be undone.</p><div className="mt-2 flex gap-2"><button className="btn" onClick={onDelete}>{t.remove}</button><button className="btn-quiet" onClick={() => setSure(false)}>{t.cancel}</button></div></div> : <button className="btn-quiet" onClick={() => setSure(true)}>{t.remove}</button>}
    </div>
  );
}
