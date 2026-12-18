import type { ReplyPatch } from "../types";
import { impactForGraph } from "./impact";
import { hash64, nodeId } from "./ids";
import type { ChangeProposal, NodeStatus, Plan, Project, ScopeNode } from "./model";

function statusWord(status: NodeStatus): string {
  if (status === "approved") return "Confirmed by you";
  if (status === "stated") return "Stated by the client";
  if (status === "excluded") return "Excluded";
  if (status === "deferred") return "Deferred";
  if (status === "proposed") return "Proposed";
  if (status === "conflicted") return "In conflict";
  return "Open";
}

function afterNodeStatus(patch: ReplyPatch, target: ScopeNode | undefined): NodeStatus {
  if (patch.kind === "removal" || patch.after.status === "excluded") return "excluded";
  if (patch.kind === "deferral" || patch.after.status === "deferred") return "deferred";
  if (target?.status === "approved") {
    if (patch.after.status === "stated" && patch.kind !== "contradiction") return "approved";
    if (patch.kind === "contradiction") return "open";
  }
  if (patch.after.status === "stated") return "stated";
  if (patch.after.status === "excluded") return "excluded";
  if (patch.after.status === "deferred") return "deferred";
  return "open";
}

function changeType(patch: ReplyPatch): "addition" | "modification" | "removal" | "contradiction" | "deferral" {
  if (patch.kind === "addition") return "addition";
  if (patch.kind === "removal") return "removal";
  if (patch.kind === "contradiction") return "contradiction";
  if (patch.kind === "deferral") return "deferral";
  return "modification";
}

export function newTargetId(patch: ReplyPatch): string {
  return nodeId("decision", `new:${patch.category}:${patch.quote}`);
}

export function proposalFromPatch(
  project: Project,
  patch: ReplyPatch,
  sourceMessageId: string,
  index: number,
): ChangeProposal {
  const target = patch.targetNodeId ? project.nodes.find((node) => node.id === patch.targetNodeId) : undefined;
  const targetId = patch.targetNodeId ?? newTargetId(patch);
  const status = afterNodeStatus(patch, target);
  const beforeText = target ? `${statusWord(target.status)}: ${target.detail}` : "Not in scope";
  const afterText = `${statusWord(status)}: ${patch.after.value}`;
  return {
    id: `proposal_${patch.id}_${index}`,
    projectId: project.id,
    sourceMessageId,
    summary: patch.reason || `${statusWord(status)} change to ${patch.title}.`,
    changes: [
      {
        type: changeType(patch),
        quote: patch.quote,
        targetNodeIds: [targetId],
        before: beforeText.slice(0, 800),
        after: afterText.slice(0, 800),
        proposedType: "decision",
        proposedTitle: patch.title,
        proposedStatus: status,
        proposedKey: patch.category === "other" ? null : patch.category,
        detail: patch.after.value.slice(0, 800),
        ...(patch.refinement ? { refinement: true } : {}),
        supportSource: "none",
      },
    ],
    impact: impactForGraph(project, target ? [targetId] : []),
    status: "pending",
    createdAt: patch.createdAt,
    decidedAt: null,
    decidedBy: null,
    decisionNote: patch.warnings
      .concat(patch.rejectedPrior ? ["A prior change for this item was rejected."] : [])
      .join(" ")
      .slice(0, 300),
    kind: patch.kind,
  };
}

function planChildId(type: "deliverable" | "acceptance", decisionId: string, title: string): string {
  return nodeId(type, `${decisionId}:plan:${title}`);
}

export function proposalFromPlan(
  project: Project,
  decisionId: string,
  tag: "a" | "b",
  plan: Plan,
  sourceMessageId: string,
  at: string,
): ChangeProposal {
  const target = project.nodes.find((node) => node.id === decisionId);
  if (!target) throw new Error("That claim is no longer in the graph.");
  const decisionChange = {
    type: "modification" as const,
    quote: plan.value.slice(0, 1200),
    targetNodeIds: [decisionId],
    before: `${statusWord(target.status)}: ${target.detail}`.slice(0, 800),
    after: `${statusWord("approved")}: ${plan.value}`.slice(0, 800),
    proposedType: "decision" as const,
    proposedTitle: target.title,
    proposedStatus: "approved" as const,
    proposedKey: target.decisionKey,
    detail: plan.value.slice(0, 800),
    supportSource: "none" as const,
  };
  const deliverables = plan.deliverables.map((title) => ({
    type: "addition" as const,
    quote: plan.value.slice(0, 1200),
    targetNodeIds: [planChildId("deliverable", decisionId, title)],
    before: "Not in scope",
    after: `Proposed: ${title}`.slice(0, 800),
    proposedType: "deliverable" as const,
    proposedTitle: title.slice(0, 160),
    proposedStatus: "proposed" as const,
    proposedKey: target.decisionKey,
    detail: `Plan ${tag.toUpperCase()} deliverable for ${target.title}.`.slice(0, 800),
  }));
  const acceptance = plan.acceptance.map((title) => ({
    type: "addition" as const,
    quote: plan.value.slice(0, 1200),
    targetNodeIds: [planChildId("acceptance", decisionId, title)],
    before: "Not in scope",
    after: `Proposed: ${title}`.slice(0, 800),
    proposedType: "acceptance" as const,
    proposedTitle: title.slice(0, 160),
    proposedStatus: "proposed" as const,
    proposedKey: target.decisionKey,
    detail: `Plan ${tag.toUpperCase()} acceptance test for ${target.title}.`.slice(0, 800),
  }));
  return {
    id: `proposal_plan_${hash64(`${decisionId}:${tag}:${at}`)}`,
    projectId: project.id,
    sourceMessageId,
    summary: `Plan ${tag.toUpperCase()} proposal: ${plan.value}`.slice(0, 300),
    changes: [decisionChange, ...deliverables, ...acceptance],
    impact: impactForGraph(project, [decisionId]),
    status: "pending",
    createdAt: at,
    decidedAt: null,
    decidedBy: null,
    decisionNote: plan.risks.join(" ").slice(0, 300),
    kind: "plan",
    planDecisionId: decisionId,
    planTag: tag,
    plan,
  };
}


