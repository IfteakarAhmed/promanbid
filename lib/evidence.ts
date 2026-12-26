import "server-only";
import { z } from "zod";
import { check, HttpError, type Actor } from "./server";
import { expiredOn } from "./readiness";
import type { Evidence } from "./types";

export const evidenceSchema = z.object({ title: z.string().trim().min(3).max(200), kind: z.string().trim().min(2).max(60).default("Certificate"), body: z.string().trim().max(2000).default(""), issuer: z.string().trim().max(160).optional(), expires_on: z.iso.date().optional() });
export async function addEvidence(a: Actor, p: z.infer<typeof evidenceSchema>, existing: Evidence[], deadline: string | null): Promise<Evidence> {
  if (p.expires_on && expiredOn({ expires_on: p.expires_on }, deadline)) throw new HttpError(400, `This proof expires on ${p.expires_on}, before the deadline. It would not count.`);
  const next = Math.max(0, ...existing.map((e) => Number(e.code.replace(/\D/g, "")) || 0)) + 1;
  return check(await a.db.from("evidence_items").insert({ workspace_id: a.workspace, visitor_id: a.visitor, code: `EV-${String(next).padStart(2, "0")}`, title: p.title, kind: p.kind, body: p.body || p.title, issuer: p.issuer || null, expires_on: p.expires_on || null }).select("*").single()) as Evidence;
}
