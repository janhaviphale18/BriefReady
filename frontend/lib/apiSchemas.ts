import { z } from "zod";

const engineSchema = z.enum(["gemini", "groq", "rules"]);
const claimStatusSchema = z.enum(["stated", "open", "excluded", "deferred"]);
const claimScopeSchema = z.enum(["first_version", "later", "unspecified"]);

const claimSchema = z.object({
  id: z.string(),
  category: z.string(),
  title: z.string(),
  quote: z.string(),
  start: z.number().int().nonnegative(),
  end: z.number().int().nonnegative(),
  status: claimStatusSchema,
  scope: claimScopeSchema,
  value: z.string(),
  normalised: z.string().optional(),
  relatesToDecision: z.string().optional(),
  reason: z.string(),
  source: z.enum(["request", "reply", "manual"]),
});

export const analysisResponseSchema = z.object({
  engine: engineSchema,
  provider: engineSchema,
  model: z.string().optional(),
  attempts: z.number().int().nonnegative(),
  saved: z.boolean(),
  sample: z.boolean(),
  claims: z.array(claimSchema),
  warnings: z.array(z.string()),
  notice: z.string(),
  analysedAt: z.string(),
});

export const verifyResponseSchema = z.object({
  results: z.array(
    z.object({
      id: z.string(),
      support: z.enum(["yes", "partly", "no"]),
      uncovered: z.string(),
      reason: z.string(),
    }),
  ),
  checked: z.boolean(),
  engine: engineSchema.optional(),
  provider: engineSchema.optional(),
  model: z.string().optional(),
  attempts: z.number().int().nonnegative().optional(),
  notice: z.string(),
});

const patchStatusSchema = z.string();

export const replyNodeInputSchema = z.object({
  id: z.string(),
  type: z.string().optional(),
  title: z.string(),
  detail: z.string(),
  status: z.string(),
  category: z.string().nullable().optional(),
  quote: z.string().optional(),
});

export const replyPatchSchema = z.object({
  id: z.string(),
  targetNodeId: z.string().nullable(),
  kind: z.enum([
    "reconfirmation",
    "refinement",
    "modification",
    "addition",
    "removal",
    "contradiction",
    "deferral",
    "clarification-needed",
    "no-change",
  ]),
  category: z.string(),
  title: z.string(),
  before: z.object({ status: patchStatusSchema, value: z.string(), title: z.string() }).nullable(),
  after: z.object({ status: patchStatusSchema, value: z.string(), title: z.string(), scope: claimScopeSchema }),
  quote: z.string(),
  start: z.number().int().nonnegative(),
  end: z.number().int().nonnegative(),
  reason: z.string(),
  warnings: z.array(z.string()),
  conflict: z.boolean(),
  refinement: z.boolean(),
  previousQuote: z.string(),
  rejectedPrior: z.boolean(),
  source: engineSchema,
  createdAt: z.string(),
});

export const replyResponseSchema = z.object({
  engine: engineSchema,
  provider: engineSchema,
  model: z.string().optional(),
  attempts: z.number().int().nonnegative(),
  saved: z.boolean(),
  patches: z.array(replyPatchSchema),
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
  plans: z.object({ planA: simulatedPlanSchema, planB: simulatedPlanSchema }),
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
    gemini: z.object({ configured: z.boolean(), model: z.string(), fallbackModel: z.string() }),
    groq: z.object({ configured: z.boolean(), model: z.string() }),
  }),
  savedSamples: z.number(),
  now: z.string(),
});
