import { beforeEach, describe, expect, it } from "vitest";
import { applyProposal, proposalFromLegacy, proposalFromScopeChange } from "@/lib/scope/changes";
import { isManualExclusion } from "@/lib/scope/exclusions";
import { nodeId } from "@/lib/scope/ids";
import { applyVariant, buildScenario, simulatableDecisions } from "@/lib/scope/simulate";
import { useScopeStore } from "@/lib/scope/store";
import { setNodeStatus } from "@/lib/scope/graphMutations";
import type { ScopeChange } from "@/lib/types";
import { proposal } from "./fixtures";
import { at, factProject, request } from "./factFixtures";

describe("atomic facts in the scope graph", () => {
  it("keeps hosting, domain, contact and notifications as separate decisions", () => {
    const project = factProject();
    const keys = project.nodes.filter((node) => node.type === "decision").map((node) => node.decisionKey);
    expect(keys).toEqual(expect.arrayContaining(["hosting", "domain", "contact", "paymentMethod", "onlinePayment"]));
    expect(keys).not.toContain("notifications");
    expect(project.nodes.find((node) => node.decisionKey === "onlinePayment")?.status).toBe("excluded");
    expect(project.nodes.find((node) => node.decisionKey === "paymentMethod")?.status).toBe("stated");
  });

  it("verifies the atomic quote against the request", () => {
    const project = factProject();
    const contact = project.nodes.find((node) => node.decisionKey === "contact");
    expect(contact?.evidence?.status).toBe("verified");
    expect(contact?.evidence?.start).toBe(request.indexOf("Add a contact form."));
  });

  it("does not add template deliverables for atomic facts", () => {
    const project = factProject();
    expect(project.nodes.some((node) => node.origin === "template")).toBe(false);
    expect(project.nodes.some((node) => node.type === "deliverable")).toBe(false);
  });
});

describe("manual exclusions survive replies and simulation", () => {
  beforeEach(() => {
    useScopeStore.setState({ dismissedSuggestions: [] });
  });

  it("marks a manual exclusion from the history note", () => {
    const project = factProject();
    const excluded = setNodeStatus(
      project,
      nodeId("decision", "pages"),
      "excluded",
      at,
      "Marked excluded by Asha.",
    ).graph;
    const pages = excluded.nodes.find((node) => node.id === nodeId("decision", "pages"));
    expect(pages && isManualExclusion(pages)).toBe(true);
  });

  it("refuses to apply a client change that would reopen a manual exclusion", () => {
    const project = factProject();
    const excluded = {
      ...project,
      ...setNodeStatus(project, nodeId("decision", "pages"), "excluded", at, "Marked excluded by Asha.").graph,
    };
    const reply = "Actually we do need a gallery page.";
    const replyMessageId = "msg_reply_test";
    const withMessage = {
      ...excluded,
      messages: [...excluded.messages, { id: replyMessageId, kind: "reply" as const, text: reply, receivedAt: at, sampleKey: null }],
    };
    const change = proposalFromLegacy(
      withMessage,
      proposal("pages", { quote: "Actually we do need a gallery page.", after: { status: "Confirmed", value: "Gallery page" } }),
      replyMessageId,
      0,
    );
    const result = applyProposal({ ...withMessage, proposals: [change] }, change.id, "Asha", "accepted", at);
    expect(result.error).toContain("excluded by you");
    expect(result.project.proposals[0]?.status).toBe("pending");
  });

  it("keeps excluded decisions out of the simulator", () => {
    const project = factProject();
    const excluded = {
      ...project,
      ...setNodeStatus(project, nodeId("decision", "pages"), "excluded", at, "Marked excluded by Asha.").graph,
    };
    expect(simulatableDecisions(excluded).some((node) => node.id === nodeId("decision", "pages"))).toBe(false);
    expect(buildScenario(excluded, nodeId("decision", "pages"), at)).toBeNull();
    expect(applyVariant(excluded, nodeId("decision", "pages"), "a", "Asha", at).error).toContain("not open");
  });
});

describe("client changes follow the agreed outcome", () => {
  it("builds the online-payment deliverables when payment is reopened online", () => {
    const project = factProject();
    const reply = "We now want online payment too.";
    const replyId = "msg_reply_online";
    const withMessage = {
      ...project,
      messages: [
        ...project.messages,
        { id: replyId, kind: "reply" as const, text: reply, receivedAt: at, sampleKey: null },
      ],
    };
    const change: ScopeChange = {
      id: "change-online-payment",
      key: "onlinePayment",
      decisionKey: "payment",
      title: "Online payment",
      before: { status: "Excluded", value: "No online payment", quote: "" },
      after: { status: "Confirmed", value: "Online payment" },
      quote: reply,
      start: 0,
      end: reply.length,
      reason: "The client wants online payment.",
      warnings: [],
      conflict: false,
      previousQuote: "",
      rejectedPrior: false,
      source: "rules",
      createdAt: at,
    };
    const clientProposal = proposalFromScopeChange(withMessage, change, replyId, 0);
    const result = applyProposal(
      { ...withMessage, proposals: [clientProposal] },
      clientProposal.id,
      "Asha",
      "accepted",
      at,
    );
    expect(result.error).toBeNull();
    const deliverables = result.project.nodes.filter((node) => node.type === "deliverable").map((node) => node.title);
    expect(deliverables).toContain("Payment step");
    expect(deliverables).not.toContain("Payment note on the confirmation");
  });

  it("removes template deliverables when the decision is excluded again", () => {
    const project = factProject();
    const onlineReply = "We now want online payment too.";
    const onlineMessage = {
      ...project,
      messages: [
        ...project.messages,
        { id: "msg_reply_online_2", kind: "reply" as const, text: onlineReply, receivedAt: at, sampleKey: null },
      ],
    };
    const acceptChange: ScopeChange = {
      id: "change-online-payment-2",
      key: "onlinePayment",
      decisionKey: "payment",
      title: "Online payment",
      before: { status: "Excluded", value: "No online payment", quote: "" },
      after: { status: "Confirmed", value: "Online payment" },
      quote: onlineReply,
      start: 0,
      end: onlineReply.length,
      reason: "The client wants online payment.",
      warnings: [],
      conflict: false,
      previousQuote: "",
      rejectedPrior: false,
      source: "rules",
      createdAt: at,
    };
    const acceptProposal = proposalFromScopeChange(onlineMessage, acceptChange, "msg_reply_online_2", 0);
    const accepted = applyProposal(
      { ...onlineMessage, proposals: [acceptProposal] },
      acceptProposal.id,
      "Asha",
      "accepted",
      at,
    ).project;
    expect(accepted.nodes.some((node) => node.title === "Payment step")).toBe(true);

    const noReply = "We do not need online payment.";
    const noMessage = {
      ...accepted,
      messages: [
        ...accepted.messages,
        { id: "msg_reply_no_payment", kind: "reply" as const, text: noReply, receivedAt: at, sampleKey: null },
      ],
    };
    const excludeChange: ScopeChange = {
      ...acceptChange,
      id: "change-no-online-payment",
      before: { status: "Confirmed", value: "Online payment", quote: onlineReply },
      after: { status: "Excluded", value: "No online payment" },
      quote: noReply,
      start: 0,
      end: noReply.length,
      reason: "The client rules it out.",
    };
    const excludeProposal = proposalFromScopeChange(noMessage, excludeChange, "msg_reply_no_payment", 0);
    const result = applyProposal(
      { ...noMessage, proposals: [excludeProposal] },
      excludeProposal.id,
      "Asha",
      "accepted",
      at,
    );
    expect(result.error).toBeNull();
    expect(result.project.nodes.some((node) => node.type === "deliverable")).toBe(false);
  });
});
