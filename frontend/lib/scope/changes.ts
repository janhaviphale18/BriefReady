import { admissionId } from "./ids";
import type { NodeHistory, NodeStatus, Project, ScopeNode } from "./model";
import { isManualExclusion } from "./exclusions";
import { locateQuote } from "./quote";
import { decisionTemplateByKey, type DecisionTemplate } from "./templates";
import { chooseVariantTag } from "./build";
import { expandDecision } from "./templateGraph";

export { impactFor, proposalFromLegacy, proposalFromScopeChange, replyMessageIdFor } from "./proposals";

function tokens(value: string): string[] {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => (word.length > 3 && word.endsWith("s") ? word.slice(0, -1) : word));
}

function overlap(words: string[], value: string): number {
  const target = new Set(tokens(value));
  return words.filter((word) => target.has(word)).length;
}

function tagForValue(template: DecisionTemplate, value: string): "a" | "b" {
  const words = tokens(value);
  const scoreA = overlap(words, template.variantA.value);
  const scoreB = overlap(words, template.variantB.value);
  if (scoreA === scoreB) return chooseVariantTag(value);
  return scoreB > scoreA ? "b" : "a";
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
  if (status === "excluded") return { nodes: keptNodes, edges: keptEdges };
  const tag = tagForValue(template, afterValue);
  const expanded = expandDecision(
    {
      key: template.key,
      status: "proposed",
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

export type ProposalDecision = "accepted" | "rejected" | "deferred" | "clarification_requested";

export function applyProposal(
  project: Project,
  proposalId: string,
  actor: string,
  decision: ProposalDecision,
  at: string,
  patch?: { after?: string },
): { project: Project; error: string | null } {
  const proposal = project.proposals.find((item) => item.id === proposalId);
  if (!proposal) return { project, error: "That change is no longer waiting for a decision." };
  if (proposal.status !== "pending") return { project, error: "That change is already decided." };
  if (decision !== "accepted") {
    const title =
      decision === "rejected"
        ? "Client change rejected"
        : decision === "clarification_requested"
          ? "Clarification requested"
          : "Client change deferred";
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
            title,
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
  const override = patch?.after?.trim() ?? "";
  let nodes = [...project.nodes];
  let edges = [...project.edges];
  for (const change of proposal.changes) {
    for (const targetId of change.targetNodeIds) {
      const existing = nodes.find((item) => item.id === targetId);
      if (existing && isManualExclusion(existing)) {
        return {
          project,
          error: `${existing.title} was excluded by you. Reopen it in the graph before applying a client change.`,
        };
      }
      const located = source ? locateQuote(source.text, change.quote) : null;
      const afterValue = (override || change.after.replace(/^[A-Za-z]+:\s*/, "")).trim();
      const nextStatus = change.proposedStatus ?? existing?.status ?? "open";
      const node: ScopeNode =
        existing ??
        {
          id: targetId,
          type: "decision",
          title: (change.proposedTitle ?? "Client decision").slice(0, 160),
          detail: afterValue.slice(0, 800),
          status: nextStatus,
          origin: "inferred",
          evidence: null,
          scenarioTag: null,
          decisionKey: change.proposedKey ?? null,
          createdAt: at,
          history: [
            {
              at,
              action: "created",
              note: "Created when a client change was accepted.",
              fromStatus: null,
              toStatus: nextStatus,
            },
          ],
        };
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
      const present = nodes.some((item) => item.id === targetId);
      nodes = present ? nodes.map((item) => (item.id === targetId ? updated : item)) : [...nodes, updated];
      if (nextStatus !== "deferred") {
        const refreshed = refreshChildren({ ...project, nodes, edges }, updated, afterValue, nextStatus, at);
        nodes = refreshed.nodes;
        edges = refreshed.edges;
      }
    }
  }

  const proposalStatus = override ? "edited" : "accepted";
  return {
    project: {
      ...project,
      nodes,
      edges,
      proposals: project.proposals.map((item) =>
        item.id === proposalId ? { ...item, status: proposalStatus, decidedAt: at, decidedBy: actor } : item,
      ),
      admissions: [
        ...project.admissions,
        {
          id: admissionId("verdict", at, proposalId),
          kind: "verdict",
          at,
          title: override ? "Client change edited and accepted" : "Client change accepted",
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
