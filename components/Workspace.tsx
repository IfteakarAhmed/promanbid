"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api } from "./api";
import { Answers, Matrix, Proposal, SourceText, Tasks } from "./CaseTabs";
import { dict } from "@/lib/i18n";
import { expiringProof } from "@/lib/guards";
import { MAX_CHARS, scanWords } from "@/lib/text";
import type { CaseData, Memory, Mode } from "@/lib/types";

type Tab = "matrix" | "answers" | "tasks" | "proposal" | "source";
type Item = { id: string; title: string; buyer: string | null; status: string };
const START: Record<string, Tab> = { matrix: "matrix", draft: "answers", critic: "answers", approve: "answers", memory: "answers", readiness: "proposal" };
const TIPS: Record<string, string> = {
  intake: "Paste text, upload a .txt file or press the sample button.",
  matrix: "Select a row to see its exact sentence in the RFP.",
  draft: "Look for the evidence codes under each answer, and for a gap where proof is missing.",
  critic: "Open Edit on any answer, press \u201cInsert a planted error\u201d, then \u201cCheck my wording\u201d.",
  approve: "Assign an owner, add a comment, then approve, edit or reject an answer.",
  memory: "Edit the Support answer and approve it. Then open the second RFP from \u201cAll cases\u201d: your wording comes back with a label.",
  readiness: "Approve an answer and watch the score change. The open disqualifier keeps it at 49 or below.",
};
const modeLabel = (m: Mode) => (m.mode === "live" ? `Live AI, ${m.model}` : m.mode === "cached" ? `Cached AI result from ${new Date(m.at).toLocaleString()}` : m.mode === "recorded" ? `Recorded AI run from ${new Date(m.at).toLocaleString()}` : m.mode === "memory" ? "Approved answers" : "Rule-based fallback, not AI");
const when = (iso: string, zone: string) => new Intl.DateTimeFormat("en-GB", { timeZone: zone, weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(iso));

export function Workspace({ tryKey, caseId }: { tryKey: string | null; caseId: string | null }) {
  const [lang, setLang] = useState<"en" | "bn">("en");
  const t = dict[lang];
  const [text, setText] = useState("");
  const [consent, setConsent] = useState(false);
  const [data, setData] = useState<CaseData | null>(null);
  const [running, setRunning] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("matrix");
  const [selected, setSelected] = useState<string | null>(null);
  const [list, setList] = useState<Item[] | null>(null);
  const [memories, setMemories] = useState<Memory[]>([]);
  const [seconds, setSeconds] = useState(0);
  const started = useRef(false);

  const refresh = useCallback(async () => {
    try { setList(await api<Item[]>("/api/rfps")); setMemories(await api<Memory[]>("/api/memories")); } catch { setList([]); }
  }, []);

  const run = useCallback(async (first: CaseData) => {
    let c = first;
    setError(null); setSeconds(0);
    const t0 = Date.now();
    const clock = setInterval(() => setSeconds(Math.round((Date.now() - t0) / 1000)), 500);
    try {
      for (let guard = 0; guard < 60; guard++) {
        const s = c.rfp.status;
        const next = s === "new" ? "analyse" : s === "analysed" ? "draft" : s === "drafted" ? "critique" : null;
        if (next) { setRunning(next); c = await api<CaseData>(`/api/rfps/${c.rfp.id}/${next}`, {}); }
        else if (["analysing", "drafting", "checking"].includes(s)) { setRunning(s === "analysing" ? "analyse" : s === "drafting" ? "draft" : "critique"); await new Promise((r) => setTimeout(r, 2000)); c = await api<CaseData>(`/api/rfps/${c.rfp.id}`); }
        else break;
        setData(c);
      }
    } catch (e) { setError((e as Error).message); }
    finally { clearInterval(clock); setRunning(null); }
  }, []);

  const open = useCallback(async (id: string) => {
    setError(null); setSelected(null); setBusy(true);
    try {
      const c = await api<CaseData>(`/api/rfps/${id}`);
      setData(c);
      window.history.replaceState(null, "", `/app?case=${id}`);
      setBusy(false);
      await run(c);
    } catch (e) { setError((e as Error).message); setBusy(false); }
  }, [run]);

  const create = useCallback(async (input: { sample?: string; text?: string }) => {
    setBusy(true); setError(null);
    try { const { id } = await api<{ id: string }>("/api/rfps", { ...input, consent: true }); await open(id); }
    catch (e) { setError((e as Error).message); setBusy(false); }
  }, [open]);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const id = setTimeout(() => {
      if (caseId) void open(caseId);
      else if (tryKey && tryKey !== "intake") { setTab(START[tryKey] ?? "matrix"); void create({ sample: "sample" }); }
      else void refresh();
    }, 0);
    return () => { clearTimeout(id); started.current = false; };
  }, [caseId, tryKey, open, create, refresh]);

  const act = useCallback(async (path: string, body: unknown) => {
    setError(null);
    try { setData(await api<CaseData>(path, body)); return true; }
    catch (e) { setError((e as Error).message); return false; }
  }, []);
  const call = useCallback(async (fn: () => Promise<unknown>) => { setError(null); try { await fn(); } catch (e) { setError((e as Error).message); } }, []);
  const home = () => { setData(null); setSelected(null); setError(null); setTab("matrix"); window.history.replaceState(null, "", "/app"); void refresh(); };
  const pick = (id: string, show = false) => { setSelected(id); if (show && window.innerWidth < 1024) setTab("source"); };

  const words = useMemo(() => scanWords(text).length, [text]);
  const danger = useMemo(() => {
    if (!data) return [];
    return data.requirements.filter((r) => r.disqualifier).flatMap((r) => {
      const a = data.answers.find((x) => x.requirement_id === r.id);
      const e = expiringProof(r.source_quote, data.evidence, data.rfp.deadline_utc);
      const blocked = data.readiness.blockers.some((b) => b.ref === r.ref);
      return e || (a && a.gaps.length && blocked) ? [{ r, why: e ? `${e.title} expires on ${e.expires_on}, before the deadline.` : "Proof is missing." }] : [];
    });
  }, [data]);

  const bar = (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-3xl">{t.h1}</h1>
      <div className="flex gap-2">
        {data && <button className="btn-quiet" onClick={home}>{t.all}</button>}
        <button className="btn-quiet" lang={lang === "en" ? "bn" : "en"} onClick={() => setLang(lang === "en" ? "bn" : "en")}>{lang === "en" ? "বাংলা" : "English"}</button>
      </div>
    </div>
  );
  const alert = error && <p role="alert" className="card mb-4 border-2 border-ink font-medium">{error}</p>;
  const tip = tryKey && TIPS[tryKey] && <p className="mb-4 border-l-4 border-accent bg-accent-soft p-3">{TIPS[tryKey]}</p>;

  if (!data) return (
    <div lang={lang}>
      {bar}{alert}{tip}
      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <section className="card space-y-4">
          <p>{t.intro}</p>
          <button className="btn w-full text-lg sm:w-auto" disabled={busy} onClick={() => create({ sample: "sample" })}>{busy ? t.working : t.trySample}</button>
          <form className="space-y-3 border-t border-line pt-4" onSubmit={(e) => { e.preventDefault(); void create({ text }); }}>
            <label className="block font-semibold" htmlFor="rfp">{t.paste}</label>
            <textarea id="rfp" className="field min-h-52" maxLength={MAX_CHARS} value={text} onChange={(e) => setText(e.target.value)} />
            <p className="text-sm text-muted" aria-live="polite">{text.length.toLocaleString()} / {MAX_CHARS.toLocaleString()} {t.chars}{text && <>. <strong className="text-ink">{words}</strong> {t.found}</>}</p>
            <label className="btn-quiet relative">{t.upload}
              <input type="file" accept=".txt,text/plain" className="absolute inset-0 cursor-pointer opacity-0" onChange={async (e) => { const f = e.target.files?.[0]; if (!f) return; const s = await f.text(); if (s.length > MAX_CHARS) setError(`This file has ${s.length.toLocaleString()} characters. The limit is ${MAX_CHARS.toLocaleString()}, so only the first part was loaded.`); setText(s.slice(0, MAX_CHARS)); e.target.value = ""; }} />
            </label>
            <label className="flex items-start gap-3"><input type="checkbox" className="mt-1 size-5 accent-accent" checked={consent} onChange={(e) => setConsent(e.target.checked)} /><span>{t.consent} <a className="underline" href="/data">/data</a></span></label>
            <button className="btn" disabled={busy || !consent || text.trim().length < 80}>{t.start}</button>
          </form>
        </section>
        <aside className="space-y-4">
          <section className="card"><h2 className="text-xl">{t.cases}</h2>
            {list === null ? <p className="mt-2 text-muted">{t.working}</p> : list.length === 0 ? <p className="mt-2 text-muted">{t.none}</p> : <ul className="mt-2 divide-y divide-line">{list.map((x) => <li key={x.id}><button className="w-full cursor-pointer py-2.5 text-left underline" onClick={() => open(x.id)}>{x.title}</button></li>)}</ul>}
            <button className="btn-quiet mt-3" disabled={busy} onClick={() => create({ sample: "second" })}>{t.trySecond}</button>
          </section>
          <section className="card space-y-3"><h2 className="text-xl">{t.yourData}</h2>
            {memories.length > 0 && <div><h3>{t.memory}</h3><ul className="mt-1 space-y-2">{memories.map((m) => <li key={m.id} className="border-t border-line pt-2 text-sm"><p className="line-clamp-3">{m.answer}</p><button className="cursor-pointer py-2 underline" onClick={() => call(async () => { await api(`/api/memories?id=${m.id}`, {}, "DELETE"); await refresh(); })}>Delete</button></li>)}</ul></div>}
            <div className="flex flex-wrap gap-2"><a className="btn-quiet" href="/api/workspace" download>{t.exportData}</a><button className="btn-quiet" onClick={() => call(async () => { await api("/api/session", { reset: true }); await refresh(); })}>{t.reset}</button></div>
          </section>
        </aside>
      </div>
    </div>
  );

  const { rfp, readiness: score } = data;
  const steps: [string, string, boolean, Mode | undefined][] = [
    ["received", t.received, true, undefined], ["analyse", t.s1, !!rfp.modes.requirement, rfp.modes.requirement], ["draft", t.s2, !!rfp.modes.proposal, rfp.modes.proposal], ["critique", t.s3, !!rfp.modes.critic, rfp.modes.critic],
  ];
  const tabs: Tab[] = ["matrix", "answers", "tasks", "proposal", "source"];
  const count: Partial<Record<Tab, number>> = { matrix: data.requirements.length, answers: data.answers.filter((a) => a.status !== "approved").length, tasks: data.tasks.filter((x) => x.status === "open").length };
  const props = { data, t, act, selected, pick };
  return (
    <div lang={lang}>
      {bar}{alert}{tip}
      <section className="card mb-4 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1"><h2 className="text-xl">{rfp.title}</h2><p className="text-muted">{rfp.buyer ?? "Buyer not stated"}</p>
            {rfp.deadline_utc ? <p className="mt-1"><strong>{when(rfp.deadline_utc, rfp.time_zone ?? "Asia/Dhaka")}</strong> {t.buyerTime} ({rfp.time_zone}{rfp.notes.zone_assumed ? ", assumed: not stated" : ""})<br /><strong>{when(rfp.deadline_utc, "Asia/Dhaka")}</strong> {t.dhakaTime}{rfp.original_deadline_utc && <><br /><span className="text-muted">Moved by an addendum from {when(rfp.original_deadline_utc, rfp.time_zone ?? "Asia/Dhaka")}</span></>}</p> : <p className="mt-1">No deadline was found. Check the document.</p>}
          </div>
          {data.answers.length > 0 && <button className="cursor-pointer text-right" onClick={() => setTab("proposal")} aria-label={`${t.readiness} ${score.score} of 100`}><span className="block text-sm">{t.readiness}</span><span className="font-serif text-4xl font-bold">{score.score}</span><span className="text-muted">/100</span><span className="block text-sm">{score.blockers.length || score.score < 100 ? t.notReady : t.ready}</span></button>}
        </div>
        <ol className="grid gap-2 sm:grid-cols-4" aria-live="polite">
          {steps.map(([k, label, done, m]) => <li key={k} className={`rounded border p-2 text-sm ${running === k ? "border-accent bg-accent-soft" : "border-line"}`}><span className="font-semibold">{done ? "✓ " : ""}{label}</span><br /><span className="text-muted">{running === k ? `${t.working}, ${seconds}s` : done ? (m ? modeLabel(m) : `${scanWords(rfp.body).length} obligation words`) : rfp.status === "not_rfp" ? "Stopped" : t.waiting}</span></li>)}
        </ol>
        {!running && !["ready", "not_rfp"].includes(rfp.status) && <button className="btn" onClick={() => run(data)}>Continue</button>}
        {rfp.notes.removed ? <p className="text-sm text-muted">{rfp.notes.removed} contact detail(s) were removed before the text was saved.</p> : null}
        {rfp.notes.stop_reason && <p className="text-sm"><strong>{t.s3}:</strong> {rfp.notes.stop_reason} {rfp.calls_used} of 4 model calls used. {rfp.notes.kb?.length ? `Guidance used: ${rfp.notes.kb.join("; ")}.` : ""}</p>}
      </section>
      {danger.map(({ r, why }) => (
        <section key={r.id} role="alert" className="mb-4 rounded-lg border-2 border-danger bg-danger-soft p-4">
          <h2 className="text-2xl text-danger">{t.disq}</h2>
          <p className="mt-1 font-semibold">{why}</p>
          <blockquote className="mt-2 border-l-4 border-danger pl-3 font-serif">&ldquo;{r.source_quote}&rdquo;</blockquote>
          <p className="mt-1 text-sm">{r.location}</p>
          <button className="btn-quiet mt-3" onClick={() => pick(r.id, true)}>{t.showSource}</button>
        </section>
      ))}
      {rfp.status === "not_rfp" ? <section className="card"><h2 className="text-xl">No matrix was made</h2><p>{rfp.notes.reason}</p><button className="btn mt-3" onClick={home}>{t.all}</button></section> : (
        <div className="grid items-start gap-5 lg:grid-cols-[1.45fr_1fr]">
          <div className="min-w-0">
            <div role="tablist" aria-label="Case sections" className="mb-4 flex gap-1 overflow-x-auto border-b border-line">
              {tabs.map((k) => <button key={k} role="tab" id={`tab-${k}`} aria-selected={tab === k} aria-controls="panel" onClick={() => setTab(k)} className={`min-h-11 shrink-0 cursor-pointer border-b-4 px-3 font-semibold ${k === "source" ? "lg:hidden" : ""} ${tab === k ? "border-accent text-accent" : "border-transparent"}`}>{t[k]}{count[k] ? ` (${count[k]})` : ""}</button>)}
            </div>
            <div role="tabpanel" id="panel" aria-labelledby={`tab-${tab}`}>
              {tab === "matrix" && <Matrix {...props} />}
              {tab === "answers" && <Answers {...props} />}
              {tab === "tasks" && <Tasks {...props} />}
              {tab === "proposal" && <Proposal {...props} onDelete={() => call(async () => { await api(`/api/rfps/${rfp.id}`, {}, "DELETE"); home(); })} />}
              {tab === "source" && <SourceText {...props} />}
            </div>
          </div>
          <div className="sticky top-4 hidden lg:block"><SourceText {...props} /></div>
        </div>
      )}
    </div>
  );
}
