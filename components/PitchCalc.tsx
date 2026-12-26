"use client";
import { useState } from "react";
import { BDT_PER_USD, FIXED_MONTHLY_USD, HOSTING_SHARE_USD, PLANS, grossMargin } from "@/lib/pricing";

type Cost = { cases: number; avgCostUsd: number; tokensIn: number; tokensOut: number } | null;
const usd = (n: number, d = 0) => `${n < 0 ? "-" : ""}$${Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d })}`;

export function PitchCalc({ cost }: { cost: Cost }) {
  const [fixed, setFixed] = useState(FIXED_MONTHLY_USD);
  const [used, setUsed] = useState<number>(PLANS.pro.rfps);
  const [adds, setAdds] = useState([1, 3, 8]);
  const perCase = cost?.avgCostUsd ?? 0;
  const price = PLANS.pro.bdt / BDT_PER_USD;
  const margin = grossMargin(PLANS.pro.bdt, used, perCase);
  const contribution = price - used * perCase - HOSTING_SHARE_USD;
  const breakEven = contribution > 0 ? Math.ceil(fixed / contribution) : null;
  const num = (v: string, max: number) => Math.min(max, Math.max(0, Number(v) || 0));
  return (
    <div className="space-y-4 text-base">
      {cost && cost.cases > 0
        ? <p><strong>{usd(perCase, 4)} per case</strong>, from {cost.cases} logged {cost.cases === 1 ? "case" : "cases"} ({cost.tokensIn.toLocaleString("en-US")} input and {cost.tokensOut.toLocaleString("en-US")} output tokens). Token prices are an Assumption.</p>
        : <p><strong>No case cost is logged yet.</strong> The figures below leave out AI cost.</p>}
      <div className="grid gap-3 sm:grid-cols-2">
        <label>Fixed cost per month, USD (Assumption)<input className="field mt-1" type="number" min={0} value={fixed} onChange={(e) => setFixed(num(e.target.value, 1e6))} /></label>
        <label>RFPs used per Pro customer a month (Assumption)<input className="field mt-1" type="number" min={0} max={PLANS.pro.rfps} value={used} onChange={(e) => setUsed(num(e.target.value, PLANS.pro.rfps))} /></label>
      </div>
      <dl className="grid gap-3 sm:grid-cols-2">
        <div className="card"><dt>Gross margin on Pro</dt><dd className="text-2xl font-bold text-accent">{(margin * 100).toFixed(1)}%</dd><dd className="text-sm text-muted">(price {usd(price, 2)} - RFPs x cost - hosting {usd(HOSTING_SHARE_USD)}) / price</dd></div>
        <div className="card"><dt>Break-even customers</dt><dd className="text-2xl font-bold text-accent">{breakEven ?? "Not reached"}</dd><dd className="text-sm text-muted">fixed cost / contribution of {usd(contribution, 2)} per customer. No salaries included.</dd></div>
      </dl>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[34rem] text-left">
          <caption className="pb-2 text-left font-semibold">12-month scenarios, Pro customers only (Assumption)</caption>
          <thead><tr className="border-b border-line"><th scope="col" className="py-2 pr-3">Scenario</th><th scope="col" className="pr-3">New customers a month</th><th scope="col" className="pr-3">Customers in month 12</th><th scope="col" className="pr-3">Revenue</th><th scope="col">After fixed cost</th></tr></thead>
          <tbody>
            {["Slow", "Middle", "Fast"].map((name, i) => {
              const months = adds[i] * 78; // 1 + 2 + ... + 12
              return (
                <tr key={name} className="border-b border-line">
                  <th scope="row" className="py-2 pr-3">{name}</th>
                  <td className="pr-3"><input aria-label={`${name}: new customers a month`} className="field max-w-24" type="number" min={0} value={adds[i]} onChange={(e) => setAdds(adds.map((x, j) => (j === i ? num(e.target.value, 10000) : x)))} /></td>
                  <td className="pr-3">{(adds[i] * 12).toLocaleString("en-US")}</td><td className="pr-3">{usd(months * price)}</td><td>{usd(months * contribution - 12 * fixed)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="text-sm text-muted">Revenue = new customers x (1 + 2 + ... + 12) x price, with nobody leaving. Salaries, sales cost, tax and payment fees are left out.</p>
    </div>
  );
}
