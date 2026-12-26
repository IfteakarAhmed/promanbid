import { z } from "zod";
const clip = (n: number) => z.string().transform((s) => s.slice(0, n));
export const requirementSchema = z.object({
  ref: clip(12), type: z.enum(["Mandatory", "Scored", "Format", "Submission"]), disqualifier: z.boolean(),
  weight: z.number().nullable(), text: clip(600), source_quote: clip(1200), location: clip(160).nullable(),
  confidence: z.number().min(0).max(1), conflicts_with: z.array(z.string()).default([]),
});
export const requirementOutput = z.object({ is_rfp: z.boolean(), title: clip(160).nullable(), buyer: clip(160).nullable(), requirements: z.array(requirementSchema).max(60) });
export const answerSchema = z.object({
  requirement_ref: z.string(), draft: clip(2500), evidence_ids: z.array(z.string()).default([]),
  gaps: z.array(z.object({ need: clip(240), owner_role: clip(60) })).default([]), status: z.string().default("draft"),
});
export const proposalOutput = z.object({ answers: z.array(answerSchema).max(60) });
export const criticOutput = z.object({ results: z.array(z.object({ requirement_ref: z.string(), pass: z.boolean(), reason: clip(400), offending_phrase: clip(300).nullable() })).max(60) });
export type RequirementOutput = z.infer<typeof requirementOutput>;
export type ProposalOutput = z.infer<typeof proposalOutput>;
export type CriticOutput = z.infer<typeof criticOutput>;
