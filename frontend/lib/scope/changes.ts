import { admissionId, edgeId, nodeId } from "./ids";
import type { NodeHistory, NodeStatus, Project, ScopeNode } from "./model";
import { locateQuote } from "./quote";
export { proposalFromPatch, proposalFromPlan, newTargetId } from "./proposalBuild";

export type ProposalDecision = "accepted" | "rejected" | "deferred" | "clarification_requested";

function planChildId(type: "deliverable" | "acceptance", decisionId: string, title: string): string {
  return nodeId(type, `${decisionId}:plan:${title}`);
}

export { planChildId };

function nonAcceptedTitle(decision: ProposalDecision): string {
  if (decision === "rejected") return "Client change rejected";
  if (decision === "clarification_requested") return "Clarification requested";
  return "Client change deferred";
}

function historyFor(
  existing: ScopeNode,
  nextStatus: NodeStatus,
  reapproved: boolean,
  approving: boolean,
  at: string,
  note: string,
): NodeHistory {
  const action: NodeHistory["action"] = reapproved
    ? "reapproved"
    : approving
      ? "approved"
      : nextStatus === "excluded"
        ? "excluded"
        : nextStatus === "deferred"
          ? "deferred"
          : "status_changed";
  return { at, action, note, fromStatus: existing.status, toStatus: nextStatus };
}

export function applyProposal(
  project: Project,
  proposalId: string,
  actor: string,
  decision: ProposalDecision,
  at: string,
  patch?: { after?: string; reapprove?: boolean },
): { project: Project; error: string | null } {
  const proposal = project.proposals.find((item) => item.id === proposalId);
  if (!proposal) return { project, error: "That change is no longer waiting for a decision." };
  if (proposal.status !== "pending") return { project, error: "That change is already decided." };
  if (decision !== "accepted") {
    const title = nonAcceptedTitle(decision);
    return {
      project: {
        ...project,
        proposals: project.proposals.map((item) =>
          item.id === proposalId ? { ...item, status: decision, decidedAt: at, decidedBy: actor } : item,
        ),
        admissions: [
          ...project.admissions,
          {
            id: admissionId("change", at, `${proposalId}:${decision}`),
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
      if (existing?.status === "approved" && !patch?.reapprove) {
        return {
          project,
          error: `${existing.title} is confirmed by you. Use Accept and re-approve; its prior approval history is kept.`,
        };
      }
      const located = source && !override && change.quote ? locateQuote(source.text, change.quote) : null;
      const fallbackDetail = change.after.replace(/^[^:]+:\s*/, "");
      const afterValue = (override || change.detail || fallbackDetail || existing?.detail || change.quote).trim();
      const baseStatus = change.proposedStatus ?? existing?.status ?? "open";
      const nextStatus: NodeStatus =
        existing?.status === "approved" && patch?.reapprove && baseStatus !== "excluded" && baseStatus !== "deferred" && baseStatus !== "open"
          ? "approved"
          : baseStatus;
      const approval = nextStatus === "approved" && existing?.status !== "approved";
      const reapproved = existing?.status === "approved" && patch?.reapprove === true && nextStatus === "approved";
      const note = reapproved
        ? "Change accepted and re-approved. Prior approval history kept."
        : approval
          ? `Approved by ${actor} when accepting this change.`
          : `Client reply accepted: ${change.quote.slice(0, 180)}`;
      const evidence = located
        ? { messageId: proposal.sourceMessageId, quote: located.text, start: located.start, end: located.end, status: "verified" as const }
        : existing?.evidence ?? null;
      if (!existing) {
        nodes = [
          ...nodes,
          {
            id: targetId,
            type: change.proposedType ?? "decision",
            title: (change.proposedTitle ?? "Client item").slice(0, 160),
            detail: afterValue.slice(0, 800),
            status: nextStatus,
            origin: located ? "client" : "freelancer",
            evidence,
            scenarioTag: null,
            decisionKey: change.proposedKey ?? null,
            createdAt: at,
            history: [
              {
                at,
                action: nextStatus === "approved" ? "approved" : "created",
                note: nextStatus === "approved" ? note : "Created when a client change was accepted.",
                fromStatus: null,
                toStatus: nextStatus,
              },
            ],
            support: "unchecked",
            supportSource: "none",
          },
        ];
        continue;
      }
      const updated: ScopeNode = {
        ...existing,
        ...(change.proposedTitle ? { title: change.proposedTitle.slice(0, 160) } : {}),
        ...(afterValue.length > 0 ? { detail: afterValue.slice(0, 800) } : {}),
        status: nextStatus,
        origin: located ? "client" : existing.origin,
        evidence: located ? evidence : existing.evidence,
        ...(change.refinement ? { refinement: true } : {}),
        support: override ? "unchecked" : existing.support,
        supportSource: override ? "none" : existing.supportSource,
        history: [...existing.history, historyFor(existing, nextStatus, reapproved, approval, at, note)].slice(-60),
      };
      nodes = nodes.map((item) => (item.id === targetId ? updated : item));
    }
  }

  if (proposal.kind === "plan" && proposal.plan) {
    const decisionId = proposal.planDecisionId ?? proposal.changes[0]?.targetNodeIds[0];
    if (decisionId) {
      const addEdge = (type: "produces" | "requires_test" | "depends_on", from: string, to: string, note: string) => {
        if (from === to) return;
        const id = edgeId(type, from, to);
        if (!edges.some((edge) => edge.id === id)) edges = [...edges, { id, type, from, to, note: note.slice(0, 240), createdAt: at }];
      };
      const deliverableIds = proposal.plan.deliverables.map((title) => planChildId("deliverable", decisionId, title));
      const acceptanceIds = proposal.plan.acceptance.map((title) => planChildId("acceptance", decisionId, title));
      for (const id of deliverableIds) addEdge("produces", decisionId, id, proposal.plan.value);
      for (const acceptanceId of acceptanceIds) for (const deliverableId of deliverableIds) addEdge("requires_test", deliverableId, acceptanceId, "");
      for (const dependencyTitle of proposal.plan.dependencies) {
        const dependency = nodes.find(
          (node) => node.type === "decision" && node.id !== decisionId && node.title.toLowerCase() === dependencyTitle.toLowerCase(),
        );
        if (dependency) addEdge("depends_on", decisionId, dependency.id, "From accepted plan.");
      }
    }
  }

  return {
    project: {
      ...project,
      nodes,
      edges,
      proposals: project.proposals.map((item) =>
        item.id === proposalId ? { ...item, status: override ? "edited" : "accepted", decidedAt: at, decidedBy: actor } : item,
      ),
      admissions: [
        ...project.admissions,
        {
          id: admissionId("verdict", at, `${proposalId}:${patch?.reapprove ? "reapproved" : "accepted"}`),
          kind: "verdict",
          at,
          title: patch?.reapprove ? "Change accepted and re-approved" : "Change accepted",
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

