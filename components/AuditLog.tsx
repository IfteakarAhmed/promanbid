"use client";
import { useState } from "react";
import { api } from "./api";
import type { AuditRow } from "@/lib/stats";

export function AuditLog({ first }: { first: AuditRow[] }) {
  const [rows, setRows] = useState(first);
  const [page, setPage] = useState(0);
  const [state, setState] = useState<{ busy?: boolean; text?: string }>({});
  const load = async (p: number) => { setState({ busy: true }); try { setRows(await api<AuditRow[]>(`/api/audit?page=${p}`)); setPage(p); setState({}); } catch (e) { setState({ text: (e as Error).message }); } };
  const verify = async () => {
    setState({ busy: true });
    try { const v = await api<{ ok: boolean; entries: number; broken_at: number | null }>("/api/audit?verify=1"); setState({ text: v.ok ? `The chain is intact. The database hashed all ${v.entries} entries again and every link matches.` : `The chain is broken at entry ${v.broken_at}.` }); }
    catch (e) { setState({ text: (e as Error).message }); }
  };
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2"><button className="btn" disabled={state.busy} onClick={verify}>{state.busy ? "Working" : "Verify chain"}</button><button className="btn-quiet" disabled={state.busy} onClick={() => load(0)}>Load latest entries</button></div>
      <p aria-live="polite" className={state.text ? "card font-semibold" : "sr-only"}>{state.text ?? ""}</p>
      {rows.length === 0 ? <p className="card">No entries on this page.</p> : (
        <div className="overflow-x-auto"><table className="w-full min-w-[44rem] border-collapse bg-card text-left text-sm">
          <caption className="sr-only">Audit entries, newest first</caption>
          <thead><tr className="border-b-2 border-line"><th className="p-2">No.</th><th className="p-2">Time (UTC)</th><th className="p-2">Who</th><th className="p-2">Action</th><th className="p-2">Target</th><th className="p-2">Previous hash</th><th className="p-2">Hash</th></tr></thead>
          <tbody>{rows.map((r) => <tr key={r.seq} className="border-b border-line align-top"><td className="p-2">{r.seq}</td><td className="p-2 whitespace-nowrap">{r.created_at.slice(0, 19).replace("T", " ")}</td><td className="p-2">{r.actor}</td><td className="p-2">{r.action}</td><td className="p-2">{r.target}</td><td className="p-2 font-mono" title={r.prev_hash}>{r.prev_hash.slice(0, 10)}</td><td className="p-2 font-mono" title={r.hash}>{r.hash.slice(0, 10)}</td></tr>)}</tbody>
        </table></div>)}
      <div className="flex gap-2"><button className="btn-quiet" disabled={state.busy || page === 0} onClick={() => load(page - 1)}>Newer</button><button className="btn-quiet" disabled={state.busy || rows.length < 25} onClick={() => load(page + 1)}>Older</button></div>
    </div>
  );
}
