"use client";
import { useState } from "react";
import { api } from "./api";
import { grossMargin, HOSTING_SHARE_USD, PLANS } from "@/lib/pricing";

export function MarginTable({ cost }: { cost: number }) {
  const [share, setShare] = useState(100);
  return (
    <div className="space-y-3">
      <label className="block max-w-md text-sm font-semibold">Share of the plan limit that is used: {share}%<input type="range" min={0} max={100} step={5} value={share} onChange={(e) => setShare(Number(e.target.value))} className="mt-2 block w-full accent-accent" /></label>
      <div className="overflow-x-auto"><table className="w-full min-w-[32rem] text-left text-sm"><thead><tr className="border-b-2 border-line"><th className="p-2">Plan</th><th className="p-2">Price (Assumption)</th><th className="p-2">RFPs a month</th><th className="p-2">Users</th><th className="p-2">Gross margin</th></tr></thead>
        <tbody>{Object.values(PLANS).map((p) => <tr key={p.name} className="border-b border-line"><td className="p-2">{p.name}</td><td className="p-2">BDT {p.bdt.toLocaleString("en-US")}</td><td className="p-2">{p.rfps}</td><td className="p-2">{p.users}</td><td className="p-2">{p.bdt ? `${(grossMargin(p.bdt, (p.rfps * share) / 100, cost) * 100).toFixed(1)}%` : `Costs USD ${(HOSTING_SHARE_USD + (p.rfps * share * cost) / 100).toFixed(2)}`}</td></tr>)}</tbody></table></div>
      <p className="text-sm text-muted">Gross margin = (plan price - RFPs used x cost per RFP - hosting share of USD {HOSTING_SHARE_USD}) / plan price. Prices, hosting share and exchange rate are assumptions.</p>
    </div>
  );
}
export function KbForm() {
  const [f, setF] = useState({ title: "", body: "" });
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <form className="space-y-3" onSubmit={async (e) => { e.preventDefault(); setMsg("Saving"); try { await api("/api/admin", { action: "kb_add", ...f }); window.location.reload(); } catch (x) { setMsg((x as Error).message); } }}>
      <label className="block text-sm font-semibold">Title<input className="field mt-1" required minLength={3} maxLength={120} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></label>
      <label className="block text-sm font-semibold">Guidance<textarea className="field mt-1" required minLength={10} maxLength={1500} value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} /></label>
      <button className="btn">Add entry</button>{msg && <p role="status">{msg}</p>}
    </form>
  );
}
