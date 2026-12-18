import type { OpenItem, ScopeChange, ScopeFact } from "./scope/apiTypes";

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

export type Engine = "gemini" | "groq" | "rules";

export interface ForkCard {
  decisionKey: DecisionKey;
  question: string;
  options: [ForkOption, ForkOption];
  source: Engine | "template";
}

export interface Question {
  id: string;
  decisionKey: DecisionKey;
  text: string;
  reason: string;
  rank: number;
}

export type Verdict = "pending" | "accepted" | "edited" | "rejected";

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
  verdict: Verdict;
  refinement?: boolean;
}

export type LedgerKind = "analysis" | "reply" | "proposal" | "verdict" | "edit";

export interface LedgerEntry {
  id: string;
  kind: LedgerKind;
  at: string;
  title: string;
  detail: string;
  quote?: string;
  verdict?: "Approved" | "Approved with edits" | "Rejected";
  before?: { status: Status; value: string };
  after?: { status: Status; value: string };
}

export interface ReplyRound {
  id: string;
  text: string;
  at: string;
  engine: Engine;
  model?: string;
  proposals: Proposal[];
  notice: string;
}

export interface ChecklistItem {
  id: string;
  title: string;
  decisionKey: DecisionKey;
  doneWhen: string | null;
  blockedBy: DecisionKey[];
  status: "Ready" | "To be confirmed";
}

export interface BlockerGroup {
  decisionKey: DecisionKey;
  title: string;
  status: Status;
  items: ChecklistItem[];
}

export interface BriefSnapshot {
  request: string;
  requirements: Requirement[];
  vagueTerms: VagueTerm[];
  forks: ForkCard[];
  questions: Question[];
  replyRounds: ReplyRound[];
  proposals: Proposal[];
  ledger: LedgerEntry[];
  briefDraft: string;
  briefEdited: boolean;
  analysisEngine: Engine | null;
  analysisNotice: string;
  analysisSaved: boolean;
  step: number;
}

export interface SavedBrief {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  data: BriefSnapshot;
}

export interface AnalysisResponse {
  engine: Engine;
  provider: Engine;
  model?: string;
  attempts: number;
  saved: boolean;
  sample: boolean;
  requirements: Requirement[];
  facts?: ScopeFact[];
  vagueTerms: VagueTerm[];
  forks: ForkCard[];
  notice: string;
  analysedAt: string;
}

export interface ReplyResponse {
  engine: Engine;
  provider: Engine;
  model?: string;
  attempts: number;
  saved: boolean;
  proposals: Proposal[];
  facts?: ScopeFact[];
  scopeChanges?: ScopeChange[];
  openItems?: OpenItem[];
  notice: string;
  readAt: string;
}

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

export type {
  ChangeKind,
  OpenItem,
  OpenItemKind,
  ReplyContext,
  ScopeChange,
  ScopeFact,
  SimulateContext,
  SimulateRef,
  SimulateResponse,
  SimulatedDeliverable,
  SimulatedPlan,
} from "./scope/apiTypes";
