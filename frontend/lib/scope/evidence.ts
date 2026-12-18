import type { NodeStatus, ScopeNode } from "./model";
import type { SupportLevel, SupportSource } from "../types";

export type EvidenceStatus = "verified" | "unverified" | "none";

export function evidenceStatusOf(node: Pick<ScopeNode, "evidence">): EvidenceStatus {
  return node.evidence?.status ?? "none";
}

export function evidenceLevelLabel(status: EvidenceStatus): string {
  if (status === "verified") return "Quote found";
  if (status === "unverified") return "Quote not found";
  return "No quote";
}

export function supportLevelLabel(level: SupportLevel | undefined, source?: SupportSource): string {
  if (!level || level === "unchecked" || !source || source === "none") return "Not checked";
  const suffix = source === "ai" ? "AI-checked" : "rules-checked";
  if (level === "supported") return `Supports the claim (${suffix})`;
  if (level === "unclear") return `Partly supports the claim (${suffix})`;
  return `Does not support the claim (${suffix})`;
}

export function statusLevelLabel(status: NodeStatus): string {
  if (status === "approved") return "Confirmed by you";
  if (status === "stated") return "Stated by the client";
  if (status === "open") return "Still open";
  if (status === "proposed") return "Proposed";
  if (status === "excluded") return "Excluded";
  if (status === "deferred") return "Deferred";
  return "In conflict";
}

function hasExplicitEdit(node: ScopeNode): boolean {
  return node.history.some((entry) => entry.action === "edited");
}

export function canApproveNode(node: ScopeNode): { ok: boolean; reason: string } {
  if (node.status === "approved") return { ok: false, reason: "This item is already confirmed by you." };
  if (node.status === "excluded" || node.status === "deferred") {
    return { ok: false, reason: "Reopen this item before approving it." };
  }
  if (node.support === "unclear" || node.support === "contradicted") {
    return {
      ok: false,
      reason: "The AI check did not fully support this wording. Edit it explicitly before approving.",
    };
  }
  if (node.evidence && node.evidence.status !== "verified") {
    return { ok: false, reason: "The quote is not found in its source message. Re-check the quote first." };
  }
  if (node.origin === "inferred" && !hasExplicitEdit(node)) {
    return { ok: false, reason: "This item is inferred, not quoted. Edit it explicitly before approving." };
  }
  if (node.type === "decision") {
    if (node.detail.trim() === "" || node.detail.trim() === "Not decided") {
      return { ok: false, reason: "Record the agreed answer before approving this decision." };
    }
    if ((node.status === "open" || node.status === "conflicted") && !hasExplicitEdit(node)) {
      return { ok: false, reason: "Record the agreed answer by editing this item before approving it." };
    }
  }
  return { ok: true, reason: "" };
}

export function isCriticalDecision(node: ScopeNode): boolean {
  if (node.type !== "decision") return false;
  if (node.status === "excluded" || node.status === "deferred") return false;
  if (node.status === "open" || node.status === "conflicted" || node.status === "proposed") return true;
  return node.status === "stated" && !node.decisionKey;
}
