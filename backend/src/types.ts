export type AiProvider = "gemini" | "groq";

export type Engine = AiProvider | "rules";

export type Status = "Confirmed" | "Unclear" | "Missing" | "Excluded" | "Deferred";

export const statuses = ["Confirmed", "Unclear", "Missing", "Excluded", "Deferred"] as const;

export type SupportLevel = "supported" | "unclear" | "contradicted" | "unchecked";

export type SupportSource = "ai" | "rules" | "none";

export const decisionKeys = [
  "booking",
  "ordering",
  "payment",
  "pages",
  "launch",
  "finishLine",
  "content",
  "accounts",
  "notifications",
  "cancellation",
  "style",
  "hosting",
  "updates",
] as const;

export type DecisionKey = (typeof decisionKeys)[number];

export type RequirementSource = "request" | "reply" | "manual";

export interface Requirement {
  id: string;
  decisionKey: DecisionKey;
  title: string;
  value: string;
  status: Status;
  quote: string;
  source: RequirementSource;
  reason: string;
}

export interface VagueTerm {
  id: string;
  phrase: string;
  explanation: string;
  decisionKey?: DecisionKey;
}

export const blockTypes = ["field", "button", "slots", "gallery", "price", "note"] as const;

export type BlockType = (typeof blockTypes)[number];

export interface PreviewBlock {
  type: BlockType;
  label: string;
  items?: string[];
}

export interface ForkOption {
  id: "a" | "b";
  title: string;
  summary: string;
  blocks: PreviewBlock[];
  workImpact: string;
}

export interface ForkCard {
  decisionKey: DecisionKey;
  question: string;
  options: [ForkOption, ForkOption];
  source: AiProvider | "template";
}

export interface Question {
  id: string;
  decisionKey: DecisionKey;
  text: string;
  reason: string;
  rank: number;
}

export interface Proposal {
  id: string;
  decisionKey: DecisionKey;
  title: string;
  before: { status: Status; value: string };
  after: { status: Status; value: string };
  quote: string;
  reason: string;
  warnings: string[];
  conflict: boolean;
  followUp: string | null;
  rejectedPrior: boolean;
  source: Engine;
  createdAt: string;
  refinement?: boolean;
}

export interface RequirementInput {
  decisionKey: DecisionKey;
  status: Status;
  value: string;
  quote: string;
  reason: string;
}

export interface ReplyRequestContext {
  decisionKey: DecisionKey;
  status: Status;
  value: string;
}

export interface ScopeFact {
  id: string;
  key: string;
  decisionKey: string;
  title: string;
  value: string;
  status: Status;
  quote: string;
  start: number;
  end: number;
  reason: string;
  source: RequirementSource;
  normalised?: string;
  support?: SupportLevel;
  supportSource?: SupportSource;
  refinement?: boolean;
}

export type OpenItemKind = "open" | "missing" | "deferred" | "exclusion_conflict" | "clarification";

export interface OpenItem {
  key: string;
  decisionKey: string;
  title: string;
  kind: OpenItemKind;
  status: Status;
  quote: string;
  reason: string;
}

export type ChangeKind = "addition" | "removal" | "modification" | "contradiction" | "deferral";

export interface ScopeChange {
  id: string;
  key: string;
  decisionKey: string;
  title: string;
  kind: ChangeKind;
  before: { status: Status; value: string; quote: string };
  after: { status: Status; value: string };
  quote: string;
  start: number;
  end: number;
  reason: string;
  warnings: string[];
  conflict: boolean;
  previousQuote: string;
  rejectedPrior: boolean;
  source: Engine;
  createdAt: string;
  normalised?: string;
  support?: SupportLevel;
  supportSource?: SupportSource;
  refinement?: boolean;
}
