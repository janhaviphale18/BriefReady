import type { Engine, RequirementSource, Status } from "../types";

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
}

export type OpenItemKind = "open" | "missing" | "deferred" | "exclusion_conflict";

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
  }>;
  messages?: Array<{ role?: string; text: string }>;
  exclusions?: Array<string | { key: string; title?: string }>;
  deferred?: Array<string | { key: string; title?: string }>;
}
