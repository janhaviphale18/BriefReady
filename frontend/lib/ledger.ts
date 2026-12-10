import { buildBlockers, buildChecklist } from "./checklist";
import { engineLabel } from "./engine";
import type { Engine, LedgerEntry, Proposal, Requirement } from "./types";

export function createId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function analysisEntry(
  requirements: Requirement[],
  at: string,
  engine: Engine,
  saved: boolean,
): LedgerEntry {
  const checklist = buildChecklist(requirements);
  const blockers = buildBlockers(requirements);
  const settled = requirements.filter(
    (requirement) => requirement.status === "Confirmed" || requirement.status === "Excluded",
  ).length;
  const open = requirements.length - settled;
  return {
    id: createId(),
    kind: "analysis",
    at,
    title: "Request analysed",
    detail: `${settled} settled, ${open} open. ${checklist.length} checklist items, ${blockers.length} blocked. ${
      saved ? "Saved sample result, rule-based." : `${engineLabel(engine)} extraction.`
    }`,
  };
}

export function replyEntry(text: string, at: string, round: number): LedgerEntry {
  return {
    id: createId(),
    kind: "reply",
    at,
    title: `Client reply ${round}`,
    detail: text,
  };
}

export function proposalEntry(proposal: Proposal): LedgerEntry {
  return {
    id: createId(),
    kind: "proposal",
    at: proposal.createdAt,
    title: `${proposal.title}: ${proposal.before.status} to ${proposal.after.status}`,
    detail: proposal.after.value,
    quote: proposal.quote,
    before: proposal.before,
    after: proposal.after,
  };
}

export function verdictEntry(
  proposal: Proposal,
  verdict: "Approved" | "Approved with edits" | "Rejected",
  after: { status: Proposal["after"]["status"]; value: string },
  at: string,
): LedgerEntry {
  return {
    id: createId(),
    kind: "verdict",
    at,
    title: `${verdict}: ${proposal.title}`,
    detail:
      verdict === "Rejected"
        ? "Nothing changed. The proposal stays out of the brief."
        : `${proposal.before.status} to ${after.status}. ${after.value}`,
    quote: proposal.quote,
    verdict,
    before: proposal.before,
    after,
  };
}

export function editEntry(
  title: string,
  detail: string,
  at: string,
  before?: { status: Proposal["before"]["status"]; value: string },
  after?: { status: Proposal["after"]["status"]; value: string },
): LedgerEntry {
  return {
    id: createId(),
    kind: "edit",
    at,
    title,
    detail,
    ...(before ? { before } : {}),
    ...(after ? { after } : {}),
  };
}

export function ledgerCounts(entries: LedgerEntry[]): {
  replies: number;
  proposals: number;
  verdicts: number;
} {
  return {
    replies: entries.filter((entry) => entry.kind === "reply").length,
    proposals: entries.filter((entry) => entry.kind === "proposal").length,
    verdicts: entries.filter((entry) => entry.kind === "verdict").length,
  };
}
