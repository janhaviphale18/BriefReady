import {
  analysisResponseSchema,
  errorResponseSchema,
  healthResponseSchema,
  replyResponseSchema,
  simulateResponseSchema,
  verifyResponseSchema,
} from "./apiSchemas";
import type {
  AnalysisResponse,
  HealthResponse,
  ReplyNodeInput,
  ReplyResponse,
  SimulateContext,
  SimulateResponse,
  VerifyResponse,
} from "./types";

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

export async function verifyClaims(
  request: string,
  claims: AnalysisResponse["claims"],
): Promise<VerifyResponse> {
  const raw = await postJson("/api/verify", {
    request,
    claims: claims.map((claim) => ({
      id: claim.id,
      title: claim.title,
      value: claim.value,
      category: claim.category,
      quote: claim.quote,
    })),
  });
  const parsed = verifyResponseSchema.safeParse(raw);
  if (!parsed.success) {
    throw new ApiError(502, "BAD_RESPONSE", "The verifier returned an unexpected result.");
  }
  return parsed.data;
}

export async function readReply(
  request: string,
  reply: string,
  nodes: ReplyNodeInput[],
  messages: Array<{ role?: string; text: string }>,
): Promise<ReplyResponse> {
  const raw = await postJson("/api/reply", { request, reply, nodes, messages });
  const parsed = replyResponseSchema.safeParse(raw);
  if (!parsed.success) {
    throw new ApiError(502, "BAD_RESPONSE", "The server returned an unexpected result. The reply is kept.");
  }
  return parsed.data;
}

export async function simulateDecision(context: SimulateContext): Promise<SimulateResponse> {
  const raw = await postJson("/api/simulate", context);
  const parsed = simulateResponseSchema.safeParse(raw);
  if (!parsed.success) {
    throw new ApiError(
      502,
      "BAD_RESPONSE",
      "The server returned an unexpected simulation. No node was changed.",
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
