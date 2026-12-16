import {
  analysisResponseSchema,
  errorResponseSchema,
  healthResponseSchema,
  replyContextSchema,
  replyResponseSchema,
  simulateResponseSchema,
} from "./apiSchemas";
import type {
  AnalysisResponse,
  HealthResponse,
  Proposal,
  ReplyContext,
  ReplyResponse,
  SimulateContext,
  SimulateResponse,
} from "./types";

export { analysisResponseSchema, healthResponseSchema } from "./apiSchemas";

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
  context?: ReplyContext,
): Promise<ReplyResponse> {
  const body = replyContextSchema.safeParse(context ?? {});
  const raw = await postJson("/api/reply", {
    request,
    reply,
    requirements,
    ...(body.success && context ? { context: body.data } : {}),
  });
  const parsed = replyResponseSchema.safeParse(raw);
  if (!parsed.success) {
    throw new ApiError(502, "BAD_RESPONSE", "The server returned an unexpected result. The reply is kept.");
  }
  const proposals: Proposal[] = parsed.data.proposals.map((proposal) => ({ ...proposal, verdict: "pending" }));
  return { ...parsed.data, proposals };
}

export async function simulateDecision(context: SimulateContext): Promise<SimulateResponse> {
  const raw = await postJson("/api/simulate", context);
  const parsed = simulateResponseSchema.safeParse(raw);
  if (!parsed.success) {
    throw new ApiError(
      502,
      "BAD_RESPONSE",
      "The server returned an unexpected simulation. The template plans are still available.",
    );
  }
  return parsed.data;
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
