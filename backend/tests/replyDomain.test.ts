import { describe, expect, it } from "vitest";
import { applyVerifierSupport, classifyReplyPatch, normaliseMeaning, type ClassifyInput } from "../src/domain/replyClassify.js";
import { dedupePatchesByTarget, resolveTarget, tokens, validClaimDraft } from "../src/domain/replyMatch.js";
import type { ReplyRequest } from "../src/schemas/index.js";
import type { ReplyNodeContext } from "../src/types.js";

function target(overrides: Partial<ReplyNodeContext> = {}): ReplyNodeContext {
  return {
    id: "node-booking",
    type: "decision",
    title: "Booking flow",
    detail: "Booking approach not decided",
    status: "open",
    category: "booking",
    quote: "Customers should be able to book tables soon.",
    ...overrides,
  };
}

function input(overrides: Partial<ClassifyInput> = {}): ClassifyInput {
  return {
    target: target(),
    category: "booking",
    title: "Booking flow",
    quote: "Customers must choose a time slot.",
    value: "Customers choose a time slot",
    afterStatus: "stated",
    scope: "first_version",
    reason: "",
    ...overrides,
  };
}

describe("reply patch classification", () => {
  it("classifies a new target as an addition and empty drafts as no-change", () => {
    expect(classifyReplyPatch(input({ target: null })).kind).toBe("addition");
    expect(classifyReplyPatch(input({ quote: "" })).kind).toBe("no-change");
    expect(classifyReplyPatch(input({ value: "" })).kind).toBe("no-change");
  });

  it("treats identical wording and status as reconfirmation", () => {
    const openSame = classifyReplyPatch(
      input({
        quote: "Booking approach not decided.",
        value: "Booking approach not decided",
        afterStatus: "open",
      }),
    );
    expect(openSame.kind).toBe("reconfirmation");
    const approvedSame = classifyReplyPatch(
      input({
        target: target({ status: "approved", detail: "Client supplies the menu" }),
        quote: "We will provide the menu.",
        value: "Client supplies the menu",
        afterStatus: "stated",
      }),
    );
    expect(approvedSame.kind).toBe("reconfirmation");
  });

  it("classifies removals and deferrals, warning when an approved item is affected", () => {
    const remove = classifyReplyPatch(
      input({
        target: target({ status: "approved", detail: "Client supplies the menu" }),
        quote: "We don't need a blog.",
        value: "No blog",
        afterStatus: "excluded",
      }),
    );
    expect(remove.kind).toBe("removal");
    expect(remove.warnings.some((line) => line.includes("re-approve"))).toBe(true);
    const defer = classifyReplyPatch(
      input({
        target: target({ status: "open" }),
        quote: "Booking can happen later.",
        value: "Booking later",
        afterStatus: "deferred",
      }),
    );
    expect(defer.kind).toBe("deferral");
    const deferApproved = classifyReplyPatch(
      input({
        target: target({ status: "approved" }),
        quote: "Booking can happen later.",
        value: "Booking later",
        afterStatus: "deferred",
      }),
    );
    expect(deferApproved.warnings.some((line) => line.includes("Defer"))).toBe(true);
  });

  it("asks for clarification when an open status follows a stated or hedged reply", () => {
    const fromStated = classifyReplyPatch(
      input({
        target: target({ status: "stated", detail: "Client supplies the menu" }),
        quote: "We might add a gallery soon.",
        value: "Gallery maybe",
        afterStatus: "open",
      }),
    );
    expect(fromStated.kind).toBe("clarification-needed");
    expect(fromStated.warnings.some((line) => line.includes("Clarification needed"))).toBe(true);
    const openDifferent = classifyReplyPatch(
      input({
        target: target({ status: "open" }),
        quote: "We need an enquiry form.",
        value: "Enquiry form",
        afterStatus: "open",
      }),
    );
    expect(openDifferent.kind).toBe("modification");
  });

  it("classifies reversals and excluded reversals as contradictions with the prior status", () => {
    const fromApproved = classifyReplyPatch(
      input({
        target: target({ status: "approved", detail: "Client supplies the menu" }),
        quote: "Actually remove the menu page.",
        value: "No menu supplied",
        afterStatus: "stated",
      }),
    );
    expect(fromApproved.kind).toBe("contradiction");
    expect(fromApproved.conflict).toBe(true);
    expect(fromApproved.warnings.some((line) => line.includes("approved"))).toBe(true);
    const fromExcluded = classifyReplyPatch(
      input({
        target: target({ status: "excluded", detail: "No online payment" }),
        quote: "We do want online payment after all.",
        value: "Online payment",
        afterStatus: "stated",
      }),
    );
    expect(fromExcluded.kind).toBe("contradiction");
    expect(fromExcluded.warnings.some((line) => line.includes("excluded"))).toBe(true);
    const fromStated = classifyReplyPatch(
      input({
        target: target({ status: "stated", detail: "Client supplies the menu" }),
        quote: "We do not want the gallery.",
        value: "No gallery",
        afterStatus: "open",
      }),
    );
    expect(fromStated.kind).toBe("clarification-needed");
  });

  it("keeps an approved item's change as refinement or modification and adds rejected-prior warnings", () => {
    const approved = target({ status: "approved", detail: "Client supplies the menu" });
    const modified = classifyReplyPatch(
      input({ target: approved, quote: "We will send all food photos.", value: "Client provides menu photography", afterStatus: "stated" }),
    );
    expect(modified.kind).toBe("modification");
    expect(modified.warnings.some((line) => line.includes("approved item"))).toBe(true);
    const refined = classifyReplyPatch(
      input({
        target: target({ status: "approved", title: "Launch timing", detail: "Launch date 15 March" }),
        quote: "Please launch on 20 March.",
        value: "Launch date 20 March",
        afterStatus: "stated",
      }),
    );
    expect(refined.kind).toBe("refinement");
    expect(refined.refinement).toBe(true);
    const rejected = classifyReplyPatch(input({ rejectedPrior: true }));
    expect(rejected.warnings.some((line) => line.includes("rejected"))).toBe(true);
  });

  it("does not invent modifications when an open item is contradicted", () => {
    const contradicted = classifyReplyPatch(
      input({ target: target({ status: "conflicted" }), quote: "Use a calendar widget.", value: "Calendar widget", afterStatus: "stated" }),
    );
    expect(contradicted.kind).toBe("modification");
    expect(contradicted.conflict).toBe(true);
    expect(normaliseMeaning("We will supply the menu.")).toBe("supply menu");
    const reversal = classifyReplyPatch(
      input({ target: target({ status: "open" }), quote: "No, cancel the booking flow.", value: "Cancel booking", afterStatus: "stated" }),
    );
    expect(reversal.kind).toBe("contradiction");
    expect(reversal.warnings.some((line) => line.includes("open"))).toBe(true);
  });
});

describe("verifier support application", () => {
  it("keeps statuses on yes and downgrades unsupported stated or approved claims to open", () => {
    expect(applyVerifierSupport("stated", "yes")).toEqual({ status: "stated", canApprove: true });
    expect(applyVerifierSupport("excluded", "yes")).toEqual({ status: "excluded", canApprove: false });
    expect(applyVerifierSupport("approved", "partly")).toEqual({ status: "open", canApprove: false });
    expect(applyVerifierSupport("stated", "no")).toEqual({ status: "open", canApprove: false });
    expect(applyVerifierSupport("deferred", "no")).toEqual({ status: "deferred", canApprove: false });
  });
});

describe("reply target matching", () => {
  const request: ReplyRequest = {
    request: "I want a modern website for my restaurant. We will provide the menu.",
    reply: "Customers must choose a time slot.",
    nodes: [
      { id: "node-booking", type: "decision", title: "Booking flow", detail: "Booking approach not decided", status: "open", category: "booking" },
      { id: "node-content", type: "decision", title: "Content supplied by client", detail: "Client supplies the menu", status: "stated", category: "content" },
    ],
    messages: [],
  };

  it("matches exact ids, category hints and overlapping meaning but not isolated unrelated words", () => {
    expect(resolveTarget("node-booking", { target: "node-booking", quote: "" }, request)).toBe("node-booking");
    expect(resolveTarget("node:node-content", { target: "x", quote: "" }, request)).toBe("node-content");
    expect(resolveTarget("new", { target: "new", quote: "" }, request)).toBeNull();
    expect(resolveTarget("", { target: "", quote: "" }, request)).toBeNull();
    expect(resolveTarget("unknown", { target: "unknown", category: "content", quote: "" }, request)).toBe("node-content");
    expect(
      resolveTarget("unknown", { target: "unknown", value: "booking approach not decided", quote: "" }, request),
    ).toBe("node-booking");
    expect(resolveTarget("unknown", { target: "unknown", value: "loyalty points", quote: "" }, request)).toBeNull();
    expect(tokens("The booking flow, maybe!")).toEqual(new Set(["booking", "flow", "maybe"]));
  });

  it("dedupes drafts by resolved target, keeping the last per target and per new category", () => {
    const deduped = dedupePatchesByTarget(
      [
        { target: "node-booking", value: "First", quote: "" },
        { target: "node-booking", value: "Second", quote: "" },
        { target: "new", category: "pages", title: "Gallery", value: "Gallery", quote: "" },
        { target: "new", category: "pages", title: "Gallery page", value: "Gallery page", quote: "" },
        { target: "new", category: "style", title: "Style", value: "Warm", quote: "" },
      ],
      request,
    );
    expect(deduped).toHaveLength(3);
    expect(deduped[0]?.targetId).toBe("node-booking");
    expect(deduped[0]?.draft.value).toBe("Second");
    expect(deduped[1]?.targetId).toBeNull();
    expect(deduped[1]?.draft.title).toBe("Gallery page");
    expect(validClaimDraft({ category: "content" })).toBe(true);
    expect(validClaimDraft(null)).toBe(false);
  });
});
