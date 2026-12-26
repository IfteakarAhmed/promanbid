import type { Answer, Evidence, Requirement } from "./types";

export const WEIGHTS = { Mandatory: 3, Scored: 2, Format: 1, Submission: 1 } as const;
export const GAP = /\[GAP\b[^\]]*\]/;
export type Readiness = { score: number; raw: number; earned: number; total: number; capped: boolean; blockers: { ref: string; reason: string }[]; openGaps: number; formula: string };

export function expiredOn(e: Pick<Evidence, "expires_on">, deadlineUtc: string | null): boolean {
  // An item valid "to" a date still counts on that date.
  const day = (deadlineUtc ?? new Date().toISOString()).slice(0, 10);
  return !!e.expires_on && e.expires_on < day;
}
export function resolved(r: Requirement, a: Answer | undefined, evidence: Evidence[], deadline: string | null): string | null {
  if (!a) return "No answer yet";
  const bad = evidence.find((e) => a.evidence_ids.includes(e.code) && expiredOn(e, deadline));
  if (bad) return `${bad.title} expires on ${bad.expires_on}, before the deadline`;
  if (GAP.test(a.draft)) return "Proof is missing";
  if (a.status !== "approved") return "Not approved yet";
  return null;
}
export function readiness(reqs: Requirement[], answers: Answer[], evidence: Evidence[], deadline: string | null): Readiness {
  let earned = 0, total = 0;
  const blockers: Readiness["blockers"] = [];
  let openGaps = 0;
  for (const r of reqs) {
    const a = answers.find((x) => x.requirement_id === r.id);
    const why = resolved(r, a, evidence, deadline);
    total += WEIGHTS[r.type];
    if (!why) earned += WEIGHTS[r.type];
    else if (r.disqualifier) blockers.push({ ref: r.ref, reason: why });
    if (a && GAP.test(a.draft)) openGaps++;
  }
  const raw = total ? Math.round((earned / total) * 100) : 0;
  const capped = blockers.length > 0 && raw > 49;
  return { score: blockers.length ? Math.min(raw, 49) : raw, raw, earned, total, capped, blockers, openGaps, formula: "Approved weight / total weight x 100. Mandatory 3, Scored 2, Format 1, Submission 1. Any open disqualifier caps the score at 49." };
}
