import { z } from "zod";
import { blockTypes, decisionKeys, statuses } from "../types.js";

export const requirementDraftSchema = z.object({
  decisionKey: z.enum(decisionKeys),
  status: z.enum(statuses),
  value: z.string().trim().max(180),
  quote: z.string().trim().max(600),
  reason: z.string().trim().max(280),
});

export const vagueTermDraftSchema = z.object({
  phrase: z.string().trim().min(1).max(80),
  explanation: z.string().trim().min(1).max(240),
  decisionKey: z.enum(decisionKeys).optional(),
});

export const previewBlockSchema = z.object({
  type: z.enum(blockTypes),
  label: z.string().trim().min(1).max(80),
  items: z.array(z.string().trim().min(1).max(40)).max(6).optional(),
});

export const forkOptionDraftSchema = z.object({
  id: z.enum(["a", "b"]),
  title: z.string().trim().min(1).max(80),
  summary: z.string().trim().min(1).max(240),
  blocks: z.array(previewBlockSchema).min(2).max(6),
  workImpact: z.string().trim().min(1).max(240),
});

export const forkDraftSchema = z.object({
  decisionKey: z.enum(decisionKeys),
  question: z.string().trim().min(1).max(240),
  options: z.array(forkOptionDraftSchema).length(2),
});

export const factDraftSchema = z.object({
  key: z.string().trim().min(1).max(60),
  decisionKey: z.string().trim().min(1).max(60).optional(),
  title: z.string().trim().min(1).max(120).optional(),
  status: z.enum(statuses),
  value: z.string().trim().max(180),
  quote: z.string().trim().max(600),
  reason: z.string().trim().max(280),
  normalised: z.string().trim().max(80).optional(),
  refinement: z.boolean().optional(),
});

export const analysisDraftSchema = z.object({
  requirements: z.array(requirementDraftSchema).max(13),
  vagueTerms: z.array(vagueTermDraftSchema).max(8),
  forks: z.array(forkDraftSchema).max(13),
  facts: z.array(factDraftSchema).max(50).optional(),
});

export const replyDraftSchema = z.object({
  proposals: z.array(requirementDraftSchema).max(8),
  facts: z.array(factDraftSchema).max(30).optional(),
  notice: z.string().trim().max(240).optional(),
});

const keyRefSchema = z.union([
  z.string().trim().min(1).max(80),
  z.object({ key: z.string().trim().min(1).max(80), title: z.string().trim().max(120).optional() }),
]);

const contextFactSchema = z.object({
  key: z.string().trim().min(1).max(60),
  decisionKey: z.string().trim().min(1).max(60).optional(),
  title: z.string().trim().max(160).optional(),
  status: z.enum(statuses),
  value: z.string().trim().max(800),
  quote: z.string().max(1200).optional(),
  start: z.number().int().nonnegative().optional(),
  end: z.number().int().nonnegative().optional(),
  reason: z.string().max(300).optional(),
  normalised: z.string().trim().max(80).optional(),
});

export const replyContextSchema = z.object({
  facts: z.array(contextFactSchema).max(80).optional(),
  messages: z
    .array(z.object({ role: z.string().trim().max(40).optional(), text: z.string().max(20000) }))
    .max(20)
    .optional(),
  exclusions: z.array(keyRefSchema).max(80).optional(),
  deferred: z.array(keyRefSchema).max(80).optional(),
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

export const replyRequestSchema = z.object({
  request: z.string().trim().min(20).max(20000),
  reply: z.string().trim().min(1, "Add the client reply.").max(20000),
  requirements: z
    .array(
      z.object({
        decisionKey: z.enum(decisionKeys),
        status: z.enum(statuses),
        value: z.string().trim().max(180),
      }),
    )
    .max(13),
  context: replyContextSchema.optional(),
});

export type RequirementDraft = z.infer<typeof requirementDraftSchema>;
export type VagueTermDraft = z.infer<typeof vagueTermDraftSchema>;
export type ForkDraft = z.infer<typeof forkDraftSchema>;
export type AnalysisDraft = z.infer<typeof analysisDraftSchema>;
export type ReplyDraft = z.infer<typeof replyDraftSchema>;
export type AnalyzeRequest = z.infer<typeof analyzeRequestSchema>;
export type ReplyRequest = z.infer<typeof replyRequestSchema>;
export type SimulationDraft = z.infer<typeof simulationDraftSchema>;
export type SimulationPlanDraft = SimulationDraft["planA"];
export type SimulateRequest = z.infer<typeof simulateRequestSchema>;
export type SimulateRef = z.infer<typeof simulateRefSchema>;
