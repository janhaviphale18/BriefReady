import type { Engine } from "../types";

export type ClaimStatus = "stated" | "open" | "excluded" | "deferred";
export type ClaimScope = "first_version" | "later" | "unspecified";
export type SupportVerdict = "yes" | "partly" | "no";

export interface Claim {
  id: string;
  category: string;
  title: string;
  quote: string;
  start: number;
  end: number;
  status: ClaimStatus;
  scope: ClaimScope;
  value: string;
  normalised?: string;
  relatesToDecision?: string;
  reason: string;
  source: "request" | "reply" | "manual";
}

export interface AnalysisResponse {
  engine: Engine;
  provider: Engine;
  model?: string;
  attempts: number;
  saved: boolean;
  sample: boolean;
  claims: Claim[];
  warnings: string[];
  notice: string;
  analysedAt: string;
}

export interface VerificationResult {
  id: string;
  support: SupportVerdict;
  uncovered: string;
  reason: string;
}

export interface VerifyResponse {
  results: VerificationResult[];
  checked: boolean;
  engine?: Engine;
  provider?: Engine;
  model?: string;
  attempts?: number;
  notice: string;
}

export type ReplyPatchKind =
  | "reconfirmation"
  | "refinement"
  | "modification"
  | "addition"
  | "removal"
  | "contradiction"
  | "deferral"
  | "clarification-needed"
  | "no-change";

export interface ReplyNodeInput {
  id: string;
  type?: string;
  title: string;
  detail: string;
  status: string;
  category?: string | null;
  quote?: string;
}

export interface ReplyPatch {
  id: string;
  targetNodeId: string | null;
  kind: ReplyPatchKind;
  category: string;
  title: string;
  before: { status: string; value: string; title: string } | null;
  after: { status: string; value: string; title: string; scope: ClaimScope };
  quote: string;
  start: number;
  end: number;
  reason: string;
  warnings: string[];
  conflict: boolean;
  refinement: boolean;
  previousQuote: string;
  rejectedPrior: boolean;
  source: Engine;
  createdAt: string;
}

export interface ReplyResponse {
  engine: Engine;
  provider: Engine;
  model?: string;
  attempts: number;
  saved: boolean;
  patches: ReplyPatch[];
  notice: string;
  readAt: string;
}

export interface SimulateRef {
  id?: string;
  key?: string;
  title: string;
}

export interface SimulateContext {
  decision: {
    id: string;
    key?: string | null;
    title: string;
    question?: string;
  };
  agreed: SimulateRef[];
  excluded: SimulateRef[];
  related: SimulateRef[];
}

export interface SimulatedDeliverable {
  title: string;
  linksTo: string;
}

export interface SimulatedPlan {
  title: string;
  deliverables: SimulatedDeliverable[];
  dependencies: string[];
  newDecisions: string[];
  questions: string[];
  risks: string[];
  acceptance: string[];
}

export interface SimulateResponse {
  source: "ai" | "template";
  engine: Engine;
  provider: Engine;
  model?: string;
  attempts: number;
  plans: { planA: SimulatedPlan; planB: SimulatedPlan };
  notice: string;
  simulatedAt: string;
}
