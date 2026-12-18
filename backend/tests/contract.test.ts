import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { z } from "zod";

function contract(name: string): unknown {
  return JSON.parse(readFileSync(new URL(`../../contract/${name}`, import.meta.url), "utf8"));
}

const claimSchema = z.object({
  id: z.string().min(1),
  category: z.string().min(1),
  title: z.string().min(1),
  quote: z.string().min(1),
  start: z.number().int().min(0),
  end: z.number().int().min(0),
  status: z.enum(["stated", "open", "excluded", "deferred"]),
  scope: z.enum(["first_version", "later", "unspecified"]),
  value: z.string(),
  normalised: z.string().optional(),
  relatesToDecision: z.string().optional(),
  reason: z.string(),
  source: z.enum(["request", "reply", "manual"]),
});

const analyzeSchema = z.object({
  engine: z.enum(["gemini", "groq", "rules"]),
  provider: z.enum(["gemini", "groq", "rules"]),
  model: z.string().optional(),
  attempts: z.number().int().min(0),
  saved: z.boolean(),
  sample: z.boolean(),
  claims: z.array(claimSchema),
  warnings: z.array(z.string()),
  notice: z.string(),
  analysedAt: z.string(),
});

const verifySchema = z.object({
  results: z.array(
    z.object({
      id: z.string(),
      support: z.enum(["yes", "partly", "no"]),
      uncovered: z.string(),
      reason: z.string(),
    }),
  ),
  checked: z.boolean(),
  engine: z.enum(["gemini", "groq", "rules"]).optional(),
  provider: z.enum(["gemini", "groq", "rules"]).optional(),
  model: z.string().optional(),
  attempts: z.number().int().min(0).optional(),
  notice: z.string(),
});

const patchSchema = z.object({
  id: z.string(),
  targetNodeId: z.string().nullable(),
  kind: z.enum(["reconfirmation", "refinement", "modification", "addition", "removal", "contradiction", "deferral", "clarification-needed", "no-change"]),
  category: z.string(),
  title: z.string(),
  before: z.object({ status: z.string(), value: z.string(), title: z.string() }).nullable(),
  after: z.object({
    status: z.enum(["stated", "open", "excluded", "deferred"]),
    value: z.string(),
    title: z.string(),
    scope: z.enum(["first_version", "later", "unspecified"]),
  }),
  quote: z.string(),
  start: z.number().int().min(0),
  end: z.number().int().min(0),
  reason: z.string(),
  warnings: z.array(z.string()),
  conflict: z.boolean(),
  refinement: z.boolean(),
  previousQuote: z.string(),
  rejectedPrior: z.boolean(),
  source: z.enum(["gemini", "groq", "rules"]),
  createdAt: z.string(),
});

const replySchema = z.object({
  engine: z.enum(["gemini", "groq", "rules"]),
  provider: z.enum(["gemini", "groq", "rules"]),
  model: z.string().optional(),
  attempts: z.number().int().min(0),
  saved: z.boolean(),
  patches: z.array(patchSchema),
  notice: z.string(),
  readAt: z.string(),
});

const planSchema = z.object({
  title: z.string().min(1),
  deliverables: z.array(z.object({ title: z.string().min(1), linksTo: z.string().min(1) })).min(1),
  dependencies: z.array(z.string()),
  newDecisions: z.array(z.string()),
  questions: z.array(z.string()),
  risks: z.array(z.string()),
  acceptance: z.array(z.string()).min(1),
});

const simulateSchema = z.object({
  source: z.enum(["ai", "template"]),
  engine: z.enum(["gemini", "groq", "rules"]),
  provider: z.enum(["gemini", "groq", "rules"]),
  model: z.string().optional(),
  attempts: z.number().int().min(0),
  plans: z.object({ planA: planSchema, planB: planSchema }),
  notice: z.string(),
  simulatedAt: z.string(),
});

const healthSchema = z.object({
  ok: z.literal(true),
  aiConfigured: z.boolean(),
  mode: z.enum(["gemini", "groq", "rules"]),
  provider: z.enum(["gemini", "groq"]),
  fallbackProvider: z.enum(["gemini", "groq"]).nullable(),
  model: z.string(),
  fallbackModel: z.string().nullable(),
  attemptOrder: z.array(z.object({ provider: z.enum(["gemini", "groq"]), model: z.string() })),
  extraction: z.enum(["ai", "rules"]),
  capabilities: z.object({ analysis: z.boolean(), reply: z.boolean(), scopeGraph: z.boolean(), simulation: z.boolean(), drift: z.boolean() }),
  providers: z.object({
    gemini: z.object({ configured: z.boolean(), model: z.string(), fallbackModel: z.string() }),
    groq: z.object({ configured: z.boolean(), model: z.string() }),
  }),
  savedSamples: z.number().int().min(1),
  now: z.string(),
});

describe("shared API contract fixtures", () => {
  it("validates the analyze rules fixture and its exact quotes", () => {
    const parsed = analyzeSchema.parse(contract("analyze.rules.json"));
    expect(parsed.engine).toBe("rules");
    expect(parsed.claims.length).toBeGreaterThan(0);
    for (const claim of parsed.claims) {
      expect(claim.end - claim.start).toBe(claim.quote.length);
      expect(claim.category).not.toMatch(/[A-Z]/);
      expect(claim.title).not.toMatch(/[a-z][A-Z]/);
    }
  });

  it("validates verify, reply, simulate and health fixtures", () => {
    expect(verifySchema.parse(contract("verify.rules.json")).checked).toBe(false);
    const reply = replySchema.parse(contract("reply.rules.json"));
    expect(reply.patches[0]?.end).toBe(reply.patches[0]?.quote.length);
    expect(simulateSchema.parse(contract("simulate.template.json")).source).toBe("template");
    const health = healthSchema.parse(contract("health.rules.json"));
    expect(health.extraction).toBe("rules");
    expect(health.savedSamples).toBe(4);
  });
});
