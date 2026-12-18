import { describe, expect, it } from "vitest";
import { applyProposal, proposalFromPatch } from "@/lib/scope/changes";
import { approveNode, updateNode } from "@/lib/scope/graphMutations";
import { messageId, nodeId } from "@/lib/scope/ids";
import { scopeCounts } from "@/lib/scope/counts";
import type { Project } from "@/lib/scope/model";
import { replyPatch } from "./fixtures";
import { makeProject, scopeAt } from "./scopeFixtures";

const at = "2026-12-16T09:00:00.000Z";
const reply = "Customers must choose a time slot.";
const replyId = messageId("reply", reply, 0);

function projectWithReply(): Project {
  const base = makeProject();
  return {
    ...base,
    messages: [...base.messages, { id: replyId, kind: "reply", text: reply, receivedAt: at, sampleKey: null }],
  };
}

function withPending(project: Project, patch = replyPatch()) {
  const change = proposalFromPatch(
    project,
    { ...patch, targetNodeId: patch.targetNodeId ?? nodeId("decision", "booking") },
    replyId,
    0,
  );
  return { change, project: { ...project, proposals: [change] } };
}

describe("client change proposals", () => {
  it("derives the real before state and quote offsets from the reply", () => {
    const project = projectWithReply();
    const { change } = withPending(project, replyPatch({ targetNodeId: nodeId("decision", "booking") }));
    expect(change.sourceMessageId).toBe(replyId);
    expect(change.status).toBe("pending");
    expect(change.changes[0]?.quote).toBe("Customers must choose a time slot.");
    expect(change.changes[0]?.before).toContain("Open:");
    expect(change.changes[0]?.proposedStatus).toBe("stated");
    expect(change.changes[0]?.proposedTitle).toBe("Booking flow");
    expect(change.impact.affectedNodeIds).toContain(nodeId("decision", "booking"));
  });

  it("applies an accepted change with verified evidence and history", () => {
    const project = projectWithReply();
    const pending = withPending(project, replyPatch({ targetNodeId: nodeId("decision", "booking") }));
    const result = applyProposal(pending.project, pending.change.id, "Asha", "accepted", at);
    expect(result.error).toBeNull();
    const booking = result.project.nodes.find((node) => node.id === nodeId("decision", "booking"));
    expect(booking?.status).toBe("stated");
    expect(booking?.detail).toContain("time slot");
    expect(booking?.evidence?.status).toBe("verified");
    expect(booking?.evidence?.start).toBe(0);
    expect(booking?.evidence?.end).toBe(reply.length);
    expect(booking?.history.at(-1)?.note).toContain("Client reply accepted");
    expect(result.project.proposals[0]?.status).toBe("accepted");
    expect(result.project.proposals[0]?.decidedBy).toBe("Asha");
    expect(result.project.admissions.some((entry) => entry.kind === "verdict")).toBe(true);
  });

  it("leaves the graph untouched when a change is rejected", () => {
    const pending = withPending(projectWithReply());
    const before = pending.project.nodes.find((node) => node.id === nodeId("decision", "booking"));
    const result = applyProposal(pending.project, pending.change.id, "Asha", "rejected", at);
    expect(result.error).toBeNull();
    const after = result.project.nodes.find((node) => node.id === nodeId("decision", "booking"));
    expect(after?.status).toBe(before?.status);
    expect(after?.detail).toBe(before?.detail);
    expect(result.project.proposals[0]?.status).toBe("rejected");
    expect(result.project.admissions.at(-1)?.title).toBe("Client change rejected");
  });

  it("defers a change without applying it", () => {
    const pending = withPending(projectWithReply());
    const result = applyProposal(pending.project, pending.change.id, "Asha", "deferred", at);
    expect(result.project.proposals[0]?.status).toBe("deferred");
    expect(result.project.nodes.find((node) => node.id === nodeId("decision", "booking"))?.status).toBe("open");
  });

  it("refuses to decide the same change twice", () => {
    const pending = withPending(projectWithReply());
    const first = applyProposal(pending.project, pending.change.id, "Asha", "accepted", at);
    const second = applyProposal(first.project, pending.change.id, "Asha", "accepted", at);
    expect(second.error).toContain("already decided");
  });

  it("reports a missing proposal instead of applying an unknown change", () => {
    const result = applyProposal(projectWithReply(), "change_missing", "Asha", "accepted", scopeAt);
    expect(result.error).toContain("no longer waiting");
  });

  it("maps a deferral to deferred status and scope", () => {
    const project = projectWithReply();
    const patch = replyPatch({
      kind: "deferral",
      targetNodeId: nodeId("decision", "booking"),
      after: { status: "deferred", value: "Decide later", title: "Booking flow", scope: "later" },
    });
    const pending = withPending(project, patch);
    const result = applyProposal(pending.project, pending.change.id, "Asha", "accepted", at);
    const booking = result.project.nodes.find((node) => node.id === nodeId("decision", "booking"));
    expect(booking?.status).toBe("deferred");
    expect(scopeCounts(result.project).deferrals).toBe(1);
  });

  it("excludes only the targeted item and leaves its category sibling alone", () => {
    const project = projectWithReply();
    const patch = replyPatch({
      kind: "removal",
      category: "pages",
      targetNodeId: nodeId("decision", "payment"),
      title: "Online payment",
      after: { status: "excluded", value: "No online payment", title: "Online payment", scope: "first_version" },
    });
    const pending = withPending(project, patch);
    const result = applyProposal(pending.project, pending.change.id, "Asha", "accepted", at);
    const payment = result.project.nodes.find((node) => node.id === nodeId("decision", "payment"));
    const content = result.project.nodes.find((node) => node.id === nodeId("decision", "content"));
    expect(payment?.status).toBe("excluded");
    expect(content?.status).toBe("stated");
  });

  it("records a clarification request without changing the graph", () => {
    const pending = withPending(projectWithReply());
    const before = pending.project.nodes.find((node) => node.id === nodeId("decision", "booking"));
    const result = applyProposal(pending.project, pending.change.id, "Asha", "clarification_requested", at);
    expect(result.project.proposals[0]?.status).toBe("clarification_requested");
    expect(result.project.nodes.find((node) => node.id === nodeId("decision", "booking"))?.status).toBe(before?.status);
    expect(result.project.admissions.at(-1)?.title).toBe("Clarification requested");
  });

  it("applies an explicit edited value and marks the proposal edited", () => {
    const pending = withPending(projectWithReply());
    const result = applyProposal(pending.project, pending.change.id, "Asha", "accepted", at, {
      after: "Live slots on weekdays only",
    });
    const booking = result.project.nodes.find((node) => node.id === nodeId("decision", "booking"));
    expect(booking?.detail).toBe("Live slots on weekdays only");
    expect(result.project.proposals[0]?.status).toBe("edited");
    expect(result.project.admissions.at(-1)?.title).toBe("Change accepted");
  });

  it("refuses to silently change an approved item until re-approval is explicit", () => {
    const project = projectWithReply();
    const contentId = nodeId("decision", "content");
    const approved = { ...project, ...approveNode(project, contentId, "Asha", at, "").graph };
    const patch = replyPatch({
      targetNodeId: contentId,
      category: "content",
      title: "Content supplied by client",
      quote: "Customers must choose a time slot.",
      after: {
        status: "stated",
        value: "Client supplies photos too",
        title: "Content supplied by client",
        scope: "first_version",
      },
    });
    const pending = withPending(approved, patch);
    const blocked = applyProposal(pending.project, pending.change.id, "Asha", "accepted", at);
    expect(blocked.error).toContain("Accept and re-approve");
    const contentBefore = blocked.project.nodes.find((node) => node.id === contentId);
    expect(contentBefore?.status).toBe("approved");
    expect(contentBefore?.detail).toBe("Client supplies the menu");
    const reapproved = applyProposal(pending.project, pending.change.id, "Asha", "accepted", at, { reapprove: true });
    expect(reapproved.error).toBeNull();
    const contentAfter = reapproved.project.nodes.find((node) => node.id === contentId);
    expect(contentAfter?.status).toBe("approved");
    expect(contentAfter?.detail).toBe("Client supplies photos too");
    expect(contentAfter?.history.map((entry) => entry.action)).toEqual(
      expect.arrayContaining(["approved", "reapproved"]),
    );
    expect(contentAfter?.history.at(-1)?.note).toContain("Prior approval history kept");
  });

  it("requires an explicit edit for inferred items and clears support on edit", () => {
    const base = makeProject();
    const inferred = {
      ...base,
      nodes: base.nodes.map((node) =>
        node.id === nodeId("decision", "style")
          ? { ...node, origin: "inferred" as const, evidence: null }
          : node,
      ),
    };
    const blocked = approveNode(inferred, nodeId("decision", "style"), "Asha", at, "");
    expect(blocked.error).toContain("inferred");
    const edited = updateNode(inferred, nodeId("decision", "style"), { detail: "Warm, quiet lighting" }, at, "Agreed");
    expect(edited.error).toBeNull();
    const allowed = approveNode(edited.graph, nodeId("decision", "style"), "Asha", at, "");
    expect(allowed.error).toBeNull();
  });
});
