export type AiProvider = "gemini" | "groq";

export type Engine = AiProvider | "rules";

export const claimStatuses = ["stated", "open", "excluded", "deferred"] as const;
export type ClaimStatus = (typeof claimStatuses)[number];

export const claimScopes = ["first_version", "later", "unspecified"] as const;
export type ClaimScope = (typeof claimScopes)[number];

export const supportVerdicts = ["yes", "partly", "no"] as const;
export type SupportVerdict = (typeof supportVerdicts)[number];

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

export interface ClaimDraft {
  category: string;
  title: string;
  quote: string;
  status: ClaimStatus;
  scope: ClaimScope;
  value: string;
  normalised?: string;
  relatesToDecision?: string;
  reason: string;
}

export const replyPatchKinds = [
  "reconfirmation",
  "refinement",
  "modification",
  "addition",
  "removal",
  "contradiction",
  "deferral",
  "clarification-needed",
  "no-change",
] as const;
export type ReplyPatchKind = (typeof replyPatchKinds)[number];

export interface ReplyNodeContext {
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

export interface VerificationResult {
  id: string;
  support: SupportVerdict;
  uncovered: string;
  reason: string;
}
