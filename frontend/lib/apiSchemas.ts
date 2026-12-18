import { z } from "zod";
import { blockTypes, decisionKeys, statuses } from "./types";

const requirementSchema = z.object({
  id: z.string(),
  decisionKey: z.enum(decisionKeys),
  title: z.string(),
  value: z.string(),
  status: z.enum(statuses),
  quote: z.string(),
  source: z.enum(["request", "reply", "manual"]),
  reason: z.string(),
});

const vagueTermSchema = z.object({
  id: z.string(),
  phrase: z.string(),
  explanation: z.string(),
  decisionKey: z.enum(decisionKeys).optional(),
});

const previewBlockSchema = z.object({
  type: z.enum(blockTypes),
  label: z.string(),
  items: z.array(z.string()).optional(),
});

const forkOptionSchema = z.object({
  id: z.enum(["a", "b"]),
  title: z.string(),
  summary: z.string(),
  blocks: z.array(previewBlockSchema),
  workImpact: z.string(),
});

const engineSchema = z.enum(["gemini", "groq", "rules"]);

const factSchema = z.object({
  id: z.string(),
  key: z.string(),
  decisionKey: z.string(),
  title: z.string(),
  value: z.string(),
  status: z.enum(statuses),
  quote: z.string(),
  start: z.number().int().nonnegative(),
  end: z.number().int().nonnegative(),
  reason: z.string(),
  source: z.enum(["request", "reply", "manual"]),
  normalised: z.string().optional(),
  support: z.enum(["supported", "unclear", "contradicted", "unchecked"]).optional(),
  supportSource: z.enum(["ai", "rules", "none"]).optional(),
  refinement: z.boolean().optional(),
});

const openItemSchema = z.object({
  key: z.string(),
  decisionKey: z.string(),
  title: z.string(),
  kind: z.enum(["open", "missing", "deferred", "exclusion_conflict", "clarification"]),
  status: z.enum(statuses),
  quote: z.string(),
  reason: z.string(),
});

const scopeChangeSchema = z.object({
  id: z.string(),
  key: z.string(),
  decisionKey: z.string(),
  title: z.string(),
  kind: z.enum(["addition", "removal", "modification", "contradiction", "deferral"]).optional(),
  before: z.object({ status: z.enum(statuses), value: z.string(), quote: z.string() }),
  after: z.object({ status: z.enum(statuses), value: z.string() }),
  quote: z.string(),
  start: z.number().int().nonnegative(),
  end: z.number().int().nonnegative(),
  reason: z.string(),
  warnings: z.array(z.string()),
  conflict: z.boolean(),
  previousQuote: z.string(),
  rejectedPrior: z.boolean(),
  source: engineSchema,
  createdAt: z.string(),
  normalised: z.string().optional(),
  support: z.enum(["supported", "unclear", "contradicted", "unchecked"]).optional(),
  supportSource: z.enum(["ai", "rules", "none"]).optional(),
  refinement: z.boolean().optional(),
});

const keyRefSchema = z.union([
  z.string(),
  z.object({ key: z.string(), title: z.string().optional() }),
]);

export const replyContextSchema = z.object({
  facts: z
    .array(
      z.object({
        key: z.string(),
        decisionKey: z.string().optional(),
        title: z.string().optional(),
        status: z.enum(statuses),
        value: z.string(),
        quote: z.string().optional(),
        start: z.number().int().nonnegative().optional(),
        end: z.number().int().nonnegative().optional(),
        reason: z.string().optional(),
        normalised: z.string().optional(),
      }),
    )
    .optional(),
  messages: z.array(z.object({ role: z.string().optional(), text: z.string() })).optional(),
  exclusions: z.array(keyRefSchema).optional(),
  deferred: z.array(keyRefSchema).optional(),
});

const forkCardSchema = z.object({
  decisionKey: z.enum(decisionKeys),
  question: z.string(),
  options: z.tuple([forkOptionSchema, forkOptionSchema]),
  source: z.enum(["gemini", "groq", "rules", "template"]),
});

const proposalSchema = z.object({
  id: z.string(),
  decisionKey: z.enum(decisionKeys),
  title: z.string(),
  before: z.object({ status: z.enum(statuses), value: z.string() }),
  after: z.object({ status: z.enum(statuses), value: z.string() }),
  quote: z.string(),
  reason: z.string(),
  warnings: z.array(z.string()),
  conflict: z.boolean(),
  followUp: z.string().nullable(),
  rejectedPrior: z.boolean(),
  source: engineSchema,
  createdAt: z.string(),
  refinement: z.boolean().optional(),
});

export const analysisResponseSchema = z.object({
  engine: engineSchema,
  provider: engineSchema,
  model: z.string().optional(),
  attempts: z.number().int().nonnegative(),
  saved: z.boolean(),
  sample: z.boolean(),
  requirements: z.array(requirementSchema),
  facts: z.array(factSchema).optional(),
  vagueTerms: z.array(vagueTermSchema),
  forks: z.array(forkCardSchema),
  notice: z.string(),
  analysedAt: z.string(),
});

export const replyResponseSchema = z.object({
  engine: engineSchema,
  provider: engineSchema,
  model: z.string().optional(),
  attempts: z.number().int().nonnegative(),
  saved: z.boolean(),
  proposals: z.array(proposalSchema),
  facts: z.array(factSchema).optional(),
  scopeChanges: z.array(scopeChangeSchema).optional(),
  openItems: z.array(openItemSchema).optional(),
  notice: z.string(),
  readAt: z.string(),
});

const simulatedPlanSchema = z.object({
  title: z.string(),
  deliverables: z.array(z.object({ title: z.string(), linksTo: z.string() })),
  dependencies: z.array(z.string()),
  newDecisions: z.array(z.string()),
  questions: z.array(z.string()),
  risks: z.array(z.string()),
  acceptance: z.array(z.string()),
});

export const simulateResponseSchema = z.object({
  source: z.enum(["ai", "template"]),
  engine: engineSchema,
  provider: engineSchema,
  model: z.string().optional(),
  attempts: z.number().int().nonnegative(),
  plans: z.object({ planA: simulatedPlanSchema, planB: simulatedPlanSchema }).nullable(),
  notice: z.string(),
  simulatedAt: z.string(),
});

export const errorResponseSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    keepText: z.boolean().optional(),
    issues: z.array(z.object({ path: z.string(), message: z.string() })).optional(),
  }),
});

export const healthResponseSchema = z.object({
  ok: z.boolean(),
  aiConfigured: z.boolean(),
  mode: engineSchema,
  provider: engineSchema,
  fallbackProvider: engineSchema.nullable(),
  model: z.string(),
  fallbackModel: z.string().nullable(),
  extraction: z.enum(["ai", "rules"]),
  capabilities: z.object({
    analysis: z.boolean(),
    reply: z.boolean(),
    scopeGraph: z.boolean(),
    simulation: z.boolean(),
    drift: z.boolean(),
  }),
  providers: z.object({
    gemini: z.object({
      configured: z.boolean(),
      model: z.string(),
      fallbackModel: z.string(),
    }),
    groq: z.object({
      configured: z.boolean(),
      model: z.string(),
    }),
  }),
  savedSamples: z.number(),
  now: z.string(),
});
