import { z } from "zod";
import { blockTypes, decisionKeys, statuses } from "./types";
import type { AnalysisResponse, HealthResponse, Proposal, ReplyResponse } from "./types";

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
});

export const analysisResponseSchema = z.object({
  engine: engineSchema,
  provider: engineSchema,
  model: z.string().optional(),
  attempts: z.number().int().nonnegative(),
  saved: z.boolean(),
  sample: z.boolean(),
  requirements: z.array(requirementSchema),
  vagueTerms: z.array(vagueTermSchema),
  forks: z.array(forkCardSchema),
  notice: z.string(),
  analysedAt: z.string(),
});

const replyResponseSchema = z.object({
  engine: engineSchema,
  provider: engineSchema,
  model: z.string().optional(),
  attempts: z.number().int().nonnegative(),
  saved: z.boolean(),
  proposals: z.array(proposalSchema),
  notice: z.string(),
  readAt: z.string(),
});

const errorResponseSchema = z.object({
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

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly keepText: boolean;

  constructor(status: number, code: string, message: string, keepText = true) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.keepText = keepText;
  }
}

async function postJson(path: string, body: unknown): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(110000),
    });
  } catch (error) {
    const timedOut = error instanceof DOMException && error.name === "TimeoutError";
    throw new ApiError(
      0,
      timedOut ? "TIMEOUT" : "NETWORK_ERROR",
      timedOut
        ? "The check took too long. Your text is kept. Try again."
        : "Could not reach the BriefReady API. Your text is kept. Check your connection and retry.",
    );
  }

  const raw: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const parsedError = errorResponseSchema.safeParse(raw);
    if (parsedError.success) {
      throw new ApiError(
        response.status,
        parsedError.data.error.code,
        parsedError.data.error.message,
        parsedError.data.error.keepText ?? true,
      );
    }
    throw new ApiError(response.status, "API_ERROR", "The server could not complete this check. Your text is kept.");
  }
  return raw;
}

export async function analyzeRequest(request: string): Promise<AnalysisResponse> {
  const raw = await postJson("/api/analyze", { request });
  const parsed = analysisResponseSchema.safeParse(raw);
  if (!parsed.success) {
    throw new ApiError(502, "BAD_RESPONSE", "The server returned an unexpected result. Your text is kept.");
  }
  return parsed.data;
}

export async function readReply(
  request: string,
  reply: string,
  requirements: Array<{ decisionKey: string; status: string; value: string }>,
): Promise<ReplyResponse> {
  const raw = await postJson("/api/reply", { request, reply, requirements });
  const parsed = replyResponseSchema.safeParse(raw);
  if (!parsed.success) {
    throw new ApiError(502, "BAD_RESPONSE", "The server returned an unexpected result. The reply is kept.");
  }
  const proposals: Proposal[] = parsed.data.proposals.map((proposal) => ({ ...proposal, verdict: "pending" }));
  return { ...parsed.data, proposals };
}

export async function fetchHealth(): Promise<HealthResponse> {
  const response = await fetch("/api/health", { signal: AbortSignal.timeout(10000) });
  const raw: unknown = await response.json().catch(() => null);
  const parsed = healthResponseSchema.safeParse(raw);
  if (!response.ok || !parsed.success) {
    throw new ApiError(response.status, "HEALTH_ERROR", "Could not read API status.");
  }
  return parsed.data;
}
