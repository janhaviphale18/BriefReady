import type { Proposal as LegacyProposal, ScopeChange, Status as LegacyStatus } from "../types";
import { changeProposalId, messageId, nodeId } from "./ids";
import type { ChangeProposal, NodeStatus, Project, ScopeNode } from "./model";
import { decisionTemplateByKey } from "./templates";

type ChangeType = ChangeProposal["changes"][number]["type"];

function legacyStatusToNode(status: LegacyStatus): NodeStatus {
  if (status === "Confirmed") return "stated";
  if (status === "Excluded") return "excluded";
  if (status === "Deferred") return "deferred";
  return "open";
}

function legacyStatusLabel(status: LegacyStatus): string {
  if (status === "Confirmed") return "Stated";
  if (status === "Excluded") return "Excluded";
  if (status === "Deferred") return "Deferred";
  return "Open";
}

function changeTypeFor(proposal: LegacyProposal): ChangeType {
  if (proposal.after.status === "Deferred") return "deferral";
  if (proposal.before.status === "Missing") return "addition";
  if (proposal.after.status === "Excluded") return "removal";
  if (proposal.conflict) return "contradiction";
  return "modification";
}

function changeTypeForScope(change: ScopeChange): ChangeType {
  if (change.kind) return change.kind;
  if (change.before.status === "Missing") return "addition";
  if (change.after.status === "Excluded") return "removal";
  if (change.conflict) return "contradiction";
  return "modification";
}

function proposedStatusForScope(change: ScopeChange): NodeStatus {
  if (change.kind === "deferral" || change.after.status === "Deferred") return "deferred";
  if (change.conflict) return "conflicted";
  return legacyStatusToNode(change.after.status);
}

function childTitle(project: Project, decisionKey: string | null, type: ScopeNode["type"]): string[] {
  return project.nodes
    .filter((node) => node.type === type && node.decisionKey === decisionKey)
    .map((node) => node.title);
}

export function impactFor(project: Project, decisionKey: string | null) {
  const decisionId = decisionKey ? nodeId("decision", decisionKey) : "";
  const template = decisionKey ? decisionTemplateByKey.get(decisionKey) : undefined;
  const dependencyTitles = (template?.dependsOn ?? [])
    .map((key) => project.nodes.find((node) => node.id === nodeId("decision", key)))
    .filter((node): node is ScopeNode => Boolean(node));
  const questions = project.nodes.filter(
    (node) => node.type === "question" && node.decisionKey === decisionKey,
  );
  return {
    deliverables: childTitle(project, decisionKey, "deliverable"),
    dependencies: dependencyTitles.map((node) => node.title),
    openDecisions: dependencyTitles
      .filter((node) => node.status !== "approved" && node.status !== "excluded")
      .map((node) => node.title),
    acceptance: childTitle(project, decisionKey, "acceptance"),
    questions: questions.map((node) => node.title),
    affectedNodeIds: [decisionId, ...dependencyTitles.map((node) => node.id), ...questions.map((node) => node.id)].filter(
      Boolean,
    ),
  };
}

export function proposalFromLegacy(
  project: Project,
  proposal: LegacyProposal,
  replyMessageId: string,
  index: number,
): ChangeProposal {
  return {
    id: changeProposalId(replyMessageId, index),
    projectId: project.id,
    sourceMessageId: replyMessageId,
    summary: proposal.reason || `Client reply changes ${proposal.title}.`,
    changes: [
      {
        type: changeTypeFor(proposal),
        quote: proposal.quote,
        targetNodeIds: [nodeId("decision", proposal.decisionKey)],
        before: `${legacyStatusLabel(proposal.before.status)}: ${proposal.before.value}`.slice(0, 800),
        after: `${legacyStatusLabel(proposal.after.status)}: ${proposal.after.value}`.slice(0, 800),
        proposedType: "decision",
        proposedTitle: proposal.title,
        proposedStatus: legacyStatusToNode(proposal.after.status),
        proposedKey: proposal.decisionKey,
        ...(proposal.refinement ? { refinement: true } : {}),
      },
    ],
    impact: impactFor(project, proposal.decisionKey),
    status: "pending",
    createdAt: proposal.createdAt,
    decidedAt: null,
    decidedBy: null,
    decisionNote: "",
  };
}

export function proposalFromScopeChange(
  project: Project,
  change: ScopeChange,
  replyMessageId: string,
  index: number,
): ChangeProposal {
  return {
    id: changeProposalId(replyMessageId, index),
    projectId: project.id,
    sourceMessageId: replyMessageId,
    summary: change.reason || `Client reply changes ${change.title}.`,
    changes: [
      {
        type: changeTypeForScope(change),
        quote: change.quote || change.title,
        targetNodeIds: [nodeId("decision", change.key)],
        before: `${legacyStatusLabel(change.before.status)}: ${change.before.value}`.slice(0, 800),
        after: `${change.kind === "deferral" ? "Deferred" : legacyStatusLabel(change.after.status)}: ${
          change.after.value
        }`.slice(0, 800),
        proposedType: "decision",
        proposedTitle: change.title,
        proposedStatus: proposedStatusForScope(change),
        proposedKey: change.key,
        ...(change.normalised ? { normalised: change.normalised } : {}),
        ...(change.support ? { support: change.support } : {}),
        ...(change.supportSource ? { supportSource: change.supportSource } : {}),
        ...(change.refinement ? { refinement: true } : {}),
      },
    ],
    impact: impactFor(project, change.key),
    status: "pending",
    createdAt: change.createdAt,
    decidedAt: null,
    decidedBy: null,
    decisionNote: change.warnings.join(" ").slice(0, 300),
  };
}

export function replyMessageIdFor(reply: string, occurrence: number): string {
  return messageId("reply", reply, occurrence);
}
