import type { Proposal as LegacyProposal, Status as LegacyStatus } from "../types";
import { admissionId, changeProposalId, messageId, nodeId } from "./ids";
import type { ChangeProposal, NodeHistory, NodeStatus, Project, ScopeNode } from "./model";
import { locateQuote } from "./quote";
import { decisionTemplateByKey } from "./templates";
import { chooseVariantTag } from "./build";
import { expandDecision } from "./templateGraph";

function legacyStatusToNode(status: LegacyStatus): NodeStatus {
  if (status === "Confirmed") return "stated";
  if (status === "Excluded") return "excluded";
  return "open";
}

function changeTypeFor(proposal: LegacyProposal): ChangeProposal["changes"][number]["type"] {
  if (proposal.before.status === "Missing") return "addition";
  if (proposal.after.status === "Excluded") return "removal";
  if (proposal.conflict) return "contradiction";
  return proposal.after.status === proposal.before.status ? "modification" : "modification";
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
        before: `${proposal.before.status}: ${proposal.before.value}`.slice(0, 800),
        after: `${proposal.after.status}: ${proposal.after.value}`.slice(0, 800),
        proposedType: "decision",
        proposedTitle: proposal.title,
        proposedStatus: legacyStatusToNode(proposal.after.status),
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

export function replyMessageIdFor(reply: string, occurrence: number): string {
  return messageId("reply", reply, occurrence);
}

function refreshChildren(
  project: Project,
  decision: ScopeNode,
  afterValue: string,
  status: NodeStatus,
  at: string,
): { nodes: ScopeNode[]; edges: Project["edges"] } {
  if (!decision.decisionKey) return { nodes: project.nodes, edges: project.edges };
  const template = decisionTemplateByKey.get(decision.decisionKey);
  if (!template) return { nodes: project.nodes, edges: project.edges };
  const removableIds = new Set(
    project.nodes
      .filter(
        (node) =>
          node.decisionKey === decision.decisionKey &&
          (node.type === "deliverable" || node.type === "acceptance") &&
          node.origin === "template" &&
          (node.status === "proposed" || node.status === "open"),
      )
      .map((node) => node.id),
  );
  const keptNodes = project.nodes.filter((node) => !removableIds.has(node.id));
  const keptEdges = project.edges.filter((edge) => !removableIds.has(edge.from) && !removableIds.has(edge.to));
  const tag = chooseVariantTag(afterValue);
  const expanded = expandDecision(
    {
      key: template.key,
      status: status === "excluded" ? "excluded" : "proposed",
      value: afterValue,
      evidence: decision.evidence,
      origin: "freelancer",
      tag,
    },
    at,
  );
  const nodes = [...keptNodes];
  for (const node of expanded.nodes) {
    if (node.id === decision.id) continue;
    if (!nodes.some((item) => item.id === node.id)) nodes.push(node);
  }
  const edges = [...keptEdges];
  for (const edge of expanded.edges) {
    if (!edges.some((item) => item.id === edge.id)) edges.push(edge);
  }
  return { nodes, edges };
}

export function applyProposal(
  project: Project,
  proposalId: string,
  actor: string,
  decision: "accepted" | "rejected" | "deferred",
  at: string,
): { project: Project; error: string | null } {
  const proposal = project.proposals.find((item) => item.id === proposalId);
  if (!proposal) return { project, error: "That change is no longer waiting for a decision." };
  if (proposal.status !== "pending") return { project, error: "That change is already decided." };
  if (decision !== "accepted") {
    return {
      project: {
        ...project,
        proposals: project.proposals.map((item) =>
          item.id === proposalId
            ? { ...item, status: decision, decidedAt: at, decidedBy: actor }
            : item,
        ),
        admissions: [
          ...project.admissions,
          {
            id: admissionId("change", at, proposalId),
            kind: "change",
            at,
            title: decision === "rejected" ? "Client change rejected" : "Client change deferred",
            detail: proposal.summary.slice(0, 600),
            quote: proposal.changes[0]?.quote ?? null,
            actor,
          },
        ],
        updatedAt: at,
      },
      error: null,
    };
  }

  const source = project.messages.find((message) => message.id === proposal.sourceMessageId);
  let nodes = [...project.nodes];
  let edges = [...project.edges];
  for (const change of proposal.changes) {
    for (const targetId of change.targetNodeIds) {
      const node = nodes.find((item) => item.id === targetId);
      if (!node) continue;
      const located = source ? locateQuote(source.text, change.quote) : null;
      const nextStatus = change.proposedStatus ?? node.status;
      const afterValue = change.after.replace(/^[A-Za-z]+:\s*/, "").trim();
      const updated: ScopeNode = {
        ...node,
        detail: afterValue.length > 0 ? afterValue.slice(0, 800) : node.detail,
        status: nextStatus,
        origin: change.proposedType ? "client" : node.origin,
        evidence: located
          ? {
              messageId: proposal.sourceMessageId,
              quote: located.text,
              start: located.start,
              end: located.end,
              status: "verified",
            }
          : node.evidence,
        history: [
          ...node.history,
          {
            at,
            action: (nextStatus === "excluded" ? "excluded" : "status_changed") as NodeHistory["action"],
            note: `Client reply accepted: ${change.quote.slice(0, 200)}`,
            fromStatus: node.status,
            toStatus: nextStatus,
          },
        ].slice(-60),
      };
      nodes = nodes.map((item) => (item.id === targetId ? updated : item));
      const refreshed = refreshChildren({ ...project, nodes, edges }, updated, afterValue, nextStatus, at);
      nodes = refreshed.nodes;
      edges = refreshed.edges;
    }
  }

  return {
    project: {
      ...project,
      nodes,
      edges,
      proposals: project.proposals.map((item) =>
        item.id === proposalId ? { ...item, status: "accepted", decidedAt: at, decidedBy: actor } : item,
      ),
      admissions: [
        ...project.admissions,
        {
          id: admissionId("verdict", at, proposalId),
          kind: "verdict",
          at,
          title: "Client change accepted",
          detail: proposal.summary.slice(0, 600),
          quote: proposal.changes[0]?.quote ?? null,
          actor,
        },
      ],
      updatedAt: at,
    },
    error: null,
  };
}
