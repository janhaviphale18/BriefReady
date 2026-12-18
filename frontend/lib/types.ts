export type Engine = "gemini" | "groq" | "rules";

export type SupportLevel = "supported" | "unclear" | "contradicted" | "unchecked";
export type SupportSource = "ai" | "rules" | "none";

export type {
  AnalysisResponse,
  Claim,
  ClaimScope,
  ClaimStatus,
  ReplyNodeInput,
  ReplyPatch,
  ReplyPatchKind,
  ReplyResponse,
  SimulateContext,
  SimulateRef,
  SimulateResponse,
  SimulatedDeliverable,
  SimulatedPlan,
  SupportVerdict,
  VerificationResult,
  VerifyResponse,
} from "./scope/apiTypes";

export interface HealthResponse {
  ok: boolean;
  aiConfigured: boolean;
  mode: Engine;
  provider: Engine;
  fallbackProvider: Engine | null;
  model: string;
  fallbackModel: string | null;
  extraction: "ai" | "rules";
  capabilities: {
    analysis: boolean;
    reply: boolean;
    scopeGraph: boolean;
    simulation: boolean;
    drift: boolean;
  };
  providers: {
    gemini: { configured: boolean; model: string; fallbackModel: string };
    groq: { configured: boolean; model: string };
  };
  savedSamples: number;
  now: string;
}
