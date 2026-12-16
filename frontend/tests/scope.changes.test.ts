import { describe, expect, it } from "vitest";
import { applyProposal, impactFor, proposalFromLegacy, proposalFromScopeChange } from "@/lib/scope/changes";
import { messageId, nodeId } from "@/lib/scope/ids";
import type { Project } from "@/lib/scope/model";
import { proposal } from "./fixtures";
import { makeProject, scopeAt } from "./scopeFixtures";

const at = "2026-12-16T09:00:00.000Z";
const reply = "Customers must choose a time slot. We don't need online payment.";

function projectWithReply(): { project: Project; replyId: string } {
  const base = makeProject();
  const replyId = messageId("reply", reply, 0);
  return {
    replyId,
    project: {
      ...base,
      messages: [
        ...base.messages,
        { id: replyId, kind: "reply", text: reply, receivedAt: at, sampleKey: null },
      ],
    },
  };
}

function withPending(project: Project, replyId: string) {
  const change = proposalFromLegacy(
    project,
    proposal("booking", {
      quote: "Customers must choose a time slot.",
      after: { status: "Confirmed", value: "Live slots with a time picker" },
      reason: "The client now states the outcome.",
    }),
    replyId,
    0,
  );
  return { change, project: { ...project, proposals: [change] } };
}

describe("client change proposals", () => {
  it("quotes the reply and lists the impact on the graph", () => {
    const { project, replyId } = projectWithReply();
    const { change } = withPending(project, replyId);
    expect(change.sourceMessageId).toBe(replyId);
    expect(change.status).toBe("pending");
    expect(change.changes[0]?.quote).toBe("Customers must choose a time slot.");
    expect(change.changes[0]?.proposedStatus).toBe("stated");
    expect(change.impact.affectedNodeIds).toContain(nodeId("decision", "booking"));
    expect(change.impact.deliverables.length).toBeGreaterThan(0);
    expect(impactFor(project, "booking").acceptance.length).toBeGreaterThan(0);
  });

  it("applies an accepted change with verified evidence and history", () => {
    const { project, replyId } = projectWithReply();
    const pending = withPending(project, replyId);
    const result = applyProposal(pending.project, pending.change.id, "Asha", "accepted", at);
    expect(result.error).toBeNull();
    const booking = result.project.nodes.find((node) => node.id === nodeId("decision", "booking"));
    expect(booking?.status).toBe("stated");
    expect(booking?.detail).toContain("time picker");
    expect(booking?.evidence?.status).toBe("verified");
    expect(booking?.evidence?.start).toBe(reply.indexOf("Customers must choose a time slot."));
    expect(booking?.history.at(-1)?.note).toContain("Client reply accepted");
    expect(result.project.proposals[0]?.status).toBe("accepted");
    expect(result.project.proposals[0]?.decidedBy).toBe("Asha");
    expect(result.project.admissions.some((entry) => entry.kind === "verdict")).toBe(true);
  });

  it("leaves the graph untouched when a change is rejected", () => {
    const { project, replyId } = projectWithReply();
    const pending = withPending(project, replyId);
    const before = pending.project.nodes.find((node) => node.id === nodeId("decision", "booking"));
    const result = applyProposal(pending.project, pending.change.id, "Asha", "rejected", at);
    expect(result.error).toBeNull();
    const after = result.project.nodes.find((node) => node.id === nodeId("decision", "booking"));
    expect(after?.status).toBe(before?.status);
    expect(after?.detail).toBe(before?.detail);
    expect(result.project.proposals[0]?.status).toBe("rejected");
    expect(result.project.admissions.at(-1)?.title).toBe("Client change rejected");
  });

  it("marks a deferred change without applying it", () => {
    const { project, replyId } = projectWithReply();
    const pending = withPending(project, replyId);
    const result = applyProposal(pending.project, pending.change.id, "Asha", "deferred", at);
    expect(result.project.proposals[0]?.status).toBe("deferred");
    expect(result.project.nodes.find((node) => node.id === nodeId("decision", "booking"))?.status).not.toBe("stated");
  });

  it("refuses to decide the same change twice", () => {
    const { project, replyId } = projectWithReply();
    const pending = withPending(project, replyId);
    const first = applyProposal(pending.project, pending.change.id, "Asha", "accepted", at);
    const second = applyProposal(first.project, pending.change.id, "Asha", "accepted", at);
    expect(second.error).toContain("already decided");
  });

  it("reports a missing proposal instead of applying an unknown change", () => {
    const { project } = projectWithReply();
    const result = applyProposal(project, "change_missing", "Asha", "accepted", scopeAt);
    expect(result.error).toContain("no longer waiting");
    expect(result.project).toBe(project);
  });

  it("maps a deferral change to a deferred decision instead of agreement", () => {
    const { project, replyId } = projectWithReply();
    const change = proposalFromScopeChange(
      project,
      {
        id: "change-defer",
        key: "booking",
        decisionKey: "booking",
        title: "Booking",
        kind: "deferral",
        before: { status: "Missing", value: "Not decided", quote: "" },
        after: { status: "Unclear", value: "Decide later" },
        quote: "We will decide the booking flow later.",
        start: 0,
        end: 38,
        reason: "The client deferred this.",
        warnings: [],
        conflict: false,
        previousQuote: "",
        rejectedPrior: false,
        source: "rules",
        createdAt: at,
      },
      replyId,
      0,
    );
    expect(change.changes[0]?.type).toBe("deferral");
    expect(change.changes[0]?.proposedStatus).toBe("deferred");
    const result = applyProposal({ ...project, proposals: [change] }, change.id, "Asha", "accepted", at);
    const booking = result.project.nodes.find((node) => node.id === nodeId("decision", "booking"));
    expect(booking?.status).toBe("deferred");
  });

  it("records a clarification request without changing the graph", () => {
    const { project, replyId } = projectWithReply();
    const pending = withPending(project, replyId);
    const before = pending.project.nodes.find((node) => node.id === nodeId("decision", "booking"));
    const result = applyProposal(pending.project, pending.change.id, "Asha", "clarification_requested", at);
    expect(result.project.proposals[0]?.status).toBe("clarification_requested");
    expect(result.project.nodes.find((node) => node.id === nodeId("decision", "booking"))?.status).toBe(before?.status);
    expect(result.project.admissions.at(-1)?.title).toBe("Clarification requested");
  });

  it("applies an edited value and marks the proposal edited", () => {
    const { project, replyId } = projectWithReply();
    const pending = withPending(project, replyId);
    const result = applyProposal(pending.project, pending.change.id, "Asha", "accepted", at, {
      after: "Live slots on weekdays only",
    });
    const booking = result.project.nodes.find((node) => node.id === nodeId("decision", "booking"));
    expect(booking?.detail).toBe("Live slots on weekdays only");
    expect(result.project.proposals[0]?.status).toBe("edited");
    expect(result.project.admissions.at(-1)?.title).toBe("Client change edited and accepted");
  });
});
