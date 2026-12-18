import type { Engine, RequirementSource, Status, SupportLevel, SupportSource } from "../types";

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
  kind?: ChangeKind;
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

export interface ReplyContext {
  facts?: Array<{
    key: string;
    decisionKey?: string;
    title?: string;
    status: Status;
    value: string;
    quote?: string;
    start?: number;
    end?: number;
    reason?: string;
    normalised?: string;
  }>;
  messages?: Array<{ role?: string; text: string }>;
  exclusions?: Array<string | { key: string; title?: string }>;
  deferred?: Array<string | { key: string; title?: string }>;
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
  plans: { planA: SimulatedPlan; planB: SimulatedPlan } | null;
  notice: string;
  simulatedAt: string;
}
