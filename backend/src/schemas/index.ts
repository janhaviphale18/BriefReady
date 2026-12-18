import { z } from "zod";
import { claimScopes, claimStatuses, supportVerdicts } from "../types.js";

const categorySchema = z
  .string()
  .trim()
  .min(1)
  .max(60)
  .transform((value) => value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "other");

export const claimDraftSchema = z.object({
  category: categorySchema,
  title: z.string().trim().min(1).max(120),
  quote: z.string().trim().max(1200).default(""),
  status: z.enum(claimStatuses),
  scope: z.enum(claimScopes).default("unspecified"),
  value: z.string().trim().max(300),
  normalised: z.string().trim().max(80).optional(),
  relatesToDecision: z.string().trim().max(80).optional(),
  reason: z.string().trim().max(280).default(""),
});

export const analysisDraftSchema = z.object({
  claims: z.array(claimDraftSchema).max(60),
});

export const verifyClaimDraftSchema = z.object({
  id: z.string().trim().min(1).max(80),
  title: z.string().trim().min(1).max(160),
  value: z.string().trim().min(1).max(300),
  category: z.string().trim().min(1).max(60),
  quote: z.string().trim().min(1).max(1200),
});

export const verifyDraftSchema = z.object({
  results: z
    .array(
      z.object({
        id: z.string().trim().min(1).max(80),
        support: z.enum(supportVerdicts),
        uncovered: z.string().trim().max(300).default(""),
        reason: z.string().trim().max(280).default(""),
      }),
    )
    .max(60),
});

export const replyPatchDraftSchema = z.object({
  target: z.string().trim().min(1).max(120),
  category: z.string().trim().max(60).optional(),
  title: z.string().trim().max(160).optional(),
  value: z.string().trim().max(400).optional(),
  quote: z.string().trim().max(1200).default(""),
  status: z.enum(claimStatuses).optional(),
  scope: z.enum(claimScopes).optional(),
  kindHint: z.string().trim().max(40).optional(),
  reason: z.string().trim().max(280).optional(),
});

export const replyDraftSchema = z.object({
  patches: z.array(replyPatchDraftSchema).max(40),
  notice: z.string().trim().max(240).optional(),
});

const replyNodeSchema = z.object({
  id: z.string().trim().min(1).max(120),
  type: z.string().trim().max(40).optional(),
  title: z.string().trim().max(160),
  detail: z.string().trim().max(800),
  status: z.string().trim().max(40),
  category: z.string().trim().max(60).nullable().optional(),
  quote: z.string().trim().max(1200).optional(),
});

export const replyRequestSchema = z.object({
  request: z.string().trim().min(20).max(20000),
  reply: z.string().trim().min(1).max(20000),
  nodes: z.array(replyNodeSchema).max(200).default([]),
  messages: z
    .array(z.object({ role: z.string().max(40).optional(), text: z.string().max(20000) }))
    .max(80)
    .default([]),
});

const simulateRefSchema = z.object({
  id: z.string().trim().min(1).max(80).optional(),
  key: z.string().trim().min(1).max(60).optional(),
  title: z.string().trim().min(1).max(160),
});

export const simulateRequestSchema = z.object({
  decision: z.object({
    id: z.string().trim().min(1).max(80),
    key: z.string().trim().min(1).max(60).nullable().optional(),
    title: z.string().trim().min(1).max(160),
    question: z.string().trim().max(240).optional(),
  }),
  agreed: z.array(simulateRefSchema).max(40).default([]),
  excluded: z.array(simulateRefSchema).max(40).default([]),
  related: z.array(simulateRefSchema).max(40).default([]),
});

const simulateDeliverableSchema = z.object({
  title: z.string().trim().min(1).max(120),
  linksTo: z.string().trim().min(1).max(160),
});

const simulatePlanSchema = z.object({
  title: z.string().trim().min(1).max(200),
  deliverables: z.array(simulateDeliverableSchema).min(1).max(12),
  dependencies: z.array(z.string().trim().min(1).max(120)).max(12),
  newDecisions: z.array(z.string().trim().min(1).max(160)).max(8),
  questions: z.array(z.string().trim().min(1).max(200)).max(8),
  risks: z.array(z.string().trim().min(1).max(200)).max(8),
  acceptance: z.array(z.string().trim().min(1).max(200)).min(1).max(8),
});

export const simulationDraftSchema = z.object({
  planA: simulatePlanSchema,
  planB: simulatePlanSchema,
});

export const analyzeRequestSchema = z.object({
  request: z.string().trim().min(20, "Add at least 20 characters.").max(20000, "Keep the request under 20000 characters."),
});

export const verifyRequestSchema = z.object({
  request: z.string().trim().min(20).max(20000),
  claims: z.array(verifyClaimDraftSchema).min(1).max(60),
});

export type ClaimDraftInput = z.infer<typeof claimDraftSchema>;
export type AnalysisDraft = z.infer<typeof analysisDraftSchema>;
export type VerifyDraft = z.infer<typeof verifyDraftSchema>;
export type ReplyDraft = z.infer<typeof replyDraftSchema>;
export type ReplyPatchDraft = z.infer<typeof replyPatchDraftSchema>;
export type ReplyRequest = z.infer<typeof replyRequestSchema>;
export type AnalyzeRequest = z.infer<typeof analyzeRequestSchema>;
export type VerifyRequest = z.infer<typeof verifyRequestSchema>;
export type SimulationDraft = z.infer<typeof simulationDraftSchema>;
export type SimulationPlanDraft = SimulationDraft["planA"];
export type SimulateRequest = z.infer<typeof simulateRequestSchema>;
export type SimulateRef = z.infer<typeof simulateRefSchema>;
export type ReplyNodeInput = z.infer<typeof replyNodeSchema>;
