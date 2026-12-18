import { admissionId } from "./ids";
import type { NodeHistory, Project, ScopeNode } from "./model";
import { isManualExclusion } from "./exclusions";
import { locateQuote } from "./quote";
import { refreshDecisionChildren } from "./graphRefresh";

export { impactFor, proposalFromLegacy, proposalFromScopeChange, replyMessageIdFor } from "./proposals";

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
        ...(change.normalised ?? node.normalised
          ? { normalised: change.normalised ?? node.normalised }
          : {}),
        ...(change.support ?? node.support ? { support: change.support ?? node.support } : {}),
        ...(change.supportSource ?? node.supportSource
          ? { supportSource: change.supportSource ?? node.supportSource }
          : {}),
        ...(change.refinement ? { refinement: true } : node.refinement ? { refinement: node.refinement } : {}),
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
            action: (nextStatus === "excluded"
              ? "excluded"
              : nextStatus === "deferred"
                ? "deferred"
                : "status_changed") as NodeHistory["action"],
            note: `${change.refinement ? "Client refinement" : "Client reply"} accepted: ${change.quote.slice(0, 200)}`,
            fromStatus: node.status,
            toStatus: nextStatus,
          },
        ].slice(-60),
      };
      const present = nodes.some((item) => item.id === targetId);
      nodes = present ? nodes.map((item) => (item.id === targetId ? updated : item)) : [...nodes, updated];
      if (nextStatus !== "deferred") {
        const refreshed = refreshDecisionChildren({ ...project, nodes, edges }, updated, afterValue, nextStatus, at);
        nodes = refreshed.nodes;
        edges = refreshed.edges;
      }
    }
  }

  const proposalStatus = override ? "edited" : "accepted";
  const acceptedKeys = new Set(
    proposal.changes.map((change) => change.proposedKey).filter((key): key is string => Boolean(key)),
  );
  return {
    project: {
      ...project,
      nodes,
      edges,
      openItems: project.openItems.filter((item) => !acceptedKeys.has(item.key)),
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
