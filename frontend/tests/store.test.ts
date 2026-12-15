import { beforeEach, describe, expect, it } from "vitest";
import { useWorkspaceStore } from "@/lib/store";
import type { Proposal, ReplyRound, SavedBrief } from "@/lib/types";
import { demoRequest, proposal, requirement } from "./fixtures";

function round(item: Proposal): ReplyRound {
  return {
    id: "round-1",
    text: "Customers must choose a time slot.",
    at: item.createdAt,
    engine: "rules",
    proposals: [item],
    notice: "One change proposed.",
  };
}

function baseState(item: Proposal, status: "Unclear" | "Missing" = "Unclear") {
  useWorkspaceStore.setState({
    request: demoRequest,
    analysedRequest: demoRequest,
    requirements: [requirement("booking", status, status === "Unclear" ? "Enquiry or live slots" : "Not decided")],
    availableForks: [],
    forks: [],
    questions: [],
    replyRounds: [round(item)],
    proposals: [item],
    ledger: [],
    briefDraft: "",
    briefEdited: false,
    draftReply: "",
    error: "",
    notice: "",
    history: [],
  });
}

describe("workspace store", () => {
  beforeEach(() => {
    useWorkspaceStore.getState().resetWorkspace();
  });

  it("blocks a new reply while proposals are pending", async () => {
    const item = proposal("booking");
    baseState(item);
    useWorkspaceStore.setState({ draftReply: "Yes, that works." });

    await useWorkspaceStore.getState().readClientReply();

    const state = useWorkspaceStore.getState();
    expect(state.error).toBe("Decide the pending proposals first.");
    expect(state.reading).toBe(false);
    expect(state.proposals).toHaveLength(1);
  });

  it("asks for reply text and an analysed request", async () => {
    useWorkspaceStore.getState().resetWorkspace();
    await useWorkspaceStore.getState().readClientReply();
    expect(useWorkspaceStore.getState().error).toBe("Paste the client reply first.");

    useWorkspaceStore.setState({ draftReply: "Yes, that works." });
    await useWorkspaceStore.getState().readClientReply();
    expect(useWorkspaceStore.getState().error).toBe("Check the original request before reading a reply.");
  });

  it("accepts a proposal and moves the requirement, checklist and ledger", () => {
    const item = proposal("booking");
    baseState(item);

    const result = useWorkspaceStore.getState().acceptProposal(item.id);
    const state = useWorkspaceStore.getState();
    const requirementAfter = state.requirements.find((entry) => entry.decisionKey === "booking");

    expect(result).toEqual({ ok: true });
    expect(requirementAfter?.status).toBe("Confirmed");
    expect(requirementAfter?.value).toBe("Live slots");
    expect(requirementAfter?.source).toBe("reply");
    expect(state.proposals).toEqual([]);
    expect(state.replyRounds[0]?.proposals[0]?.verdict).toBe("accepted");
    expect(state.ledger).toHaveLength(1);
    expect(state.ledger[0]?.verdict).toBe("Approved");
    expect(state.history).toHaveLength(1);
    expect(state.briefDraft).toContain("Booking flow: Live slots");
  });

  it("records an edited verdict with the freelancer wording", () => {
    const item = proposal("booking");
    baseState(item);

    const result = useWorkspaceStore.getState().acceptProposal(item.id, {
      status: "Confirmed",
      value: "Live slots with a 24 hour hold",
    });
    const state = useWorkspaceStore.getState();
    const requirementAfter = state.requirements.find((entry) => entry.decisionKey === "booking");

    expect(result).toEqual({ ok: true });
    expect(requirementAfter?.value).toBe("Live slots with a 24 hour hold");
    expect(state.replyRounds[0]?.proposals[0]?.verdict).toBe("edited");
    expect(state.ledger[0]?.verdict).toBe("Approved with edits");
    expect(state.notice).toContain("Edited verdict saved");
  });

  it("refuses a Confirmed edit backed by hedged words", () => {
    const item = proposal("style", {
      quote: "The design might be simple.",
      after: { status: "Confirmed", value: "Simple" },
    });
    baseState(item);

    const result = useWorkspaceStore.getState().acceptProposal(item.id, {
      status: "Confirmed",
      value: "Simple",
    });

    expect(result.ok).toBe(false);
    expect(result.error).toContain("hedged");
    expect(useWorkspaceStore.getState().proposals).toHaveLength(1);
  });

  it("rejects a proposal without changing the requirement", () => {
    const item = proposal("payment", {
      after: { status: "Excluded", value: "No online payment" },
    });
    baseState(item);

    useWorkspaceStore.getState().rejectProposal(item.id);
    const state = useWorkspaceStore.getState();
    const requirementAfter = state.requirements.find((entry) => entry.decisionKey === "booking");

    expect(requirementAfter?.status).toBe("Unclear");
    expect(state.proposals).toEqual([]);
    expect(state.replyRounds[0]?.proposals[0]?.verdict).toBe("rejected");
    expect(state.ledger[0]?.verdict).toBe("Rejected");
    expect(state.notice).toBe("Rejected. Nothing changed in the brief.");
  });

  it("undoes the last verdict", () => {
    const item = proposal("booking");
    baseState(item);
    useWorkspaceStore.getState().acceptProposal(item.id);

    useWorkspaceStore.getState().undoLastVerdict();
    const state = useWorkspaceStore.getState();
    const requirementAfter = state.requirements.find((entry) => entry.decisionKey === "booking");

    expect(requirementAfter?.status).toBe("Unclear");
    expect(state.proposals).toHaveLength(1);
    expect(state.history).toHaveLength(0);
    expect(state.notice).toBe("Last verdict undone. The proposal is back for review.");
  });

  it("opens a saved request with no decisions at the paste step", () => {
    const brief: SavedBrief = {
      id: "saved-draft",
      name: "Draft request",
      createdAt: "2026-12-10T10:00:00.000Z",
      updatedAt: "2026-12-10T10:00:00.000Z",
      data: {
        request: demoRequest,
        requirements: [],
        vagueTerms: [],
        forks: [],
        questions: [],
        replyRounds: [],
        proposals: [],
        ledger: [],
        briefDraft: "",
        briefEdited: false,
        analysisEngine: null,
        analysisNotice: "",
        analysisSaved: false,
        step: 0,
      },
    };

    useWorkspaceStore.getState().openSaved(brief);

    expect(useWorkspaceStore.getState().step).toBe(0);
    expect(useWorkspaceStore.getState().request).toBe(demoRequest);
  });

  it("keeps the analysis and marks the request dirty when the text changes", () => {
    const item = proposal("booking");
    baseState(item);
    useWorkspaceStore.setState({ step: 3, currentBriefId: "saved-1", currentBriefName: "Restaurant" });

    useWorkspaceStore.getState().setRequest("A different client brief that needs a new website.");

    const state = useWorkspaceStore.getState();
    expect(state.request).toBe("A different client brief that needs a new website.");
    expect(state.requirements).toHaveLength(1);
    expect(state.replyRounds).toHaveLength(1);
    expect(state.proposals).toHaveLength(1);
    expect(state.requestDirty).toBe(true);
    expect(state.notice).toContain("Re-run the check");
    expect(state.step).toBe(3);
  });

  it("clears the dirty flag when the same request is restored", () => {
    const item = proposal("booking");
    baseState(item);
    useWorkspaceStore.getState().setRequest("A different client brief that needs a new website.");
    useWorkspaceStore.getState().setRequest(demoRequest);

    const state = useWorkspaceStore.getState();
    expect(state.requestDirty).toBe(false);
    expect(state.requirements).toHaveLength(1);
  });

  it("keeps the analysis when the request text is unchanged", () => {
    const item = proposal("booking");
    baseState(item);

    useWorkspaceStore.getState().setRequest(demoRequest);

    const state = useWorkspaceStore.getState();
    expect(state.requirements).toHaveLength(1);
    expect(state.proposals).toHaveLength(1);
    expect(state.replyRounds).toHaveLength(1);
  });

  it("updates the request text without a reset before any check", () => {
    useWorkspaceStore.setState({ request: "", draftReply: "Saved reply" });

    useWorkspaceStore.getState().setRequest("A brand new client request for a shop.");

    const state = useWorkspaceStore.getState();
    expect(state.request).toBe("A brand new client request for a shop.");
    expect(state.draftReply).toBe("Saved reply");
  });

  it("adds a manual decision only with an exact quote", () => {
    useWorkspaceStore.setState({ request: demoRequest, requirements: [] });

    const missingQuote = useWorkspaceStore.getState().addRequirement({
      decisionKey: "content",
      status: "Confirmed",
      value: "Client supplies the menu",
      quote: "",
    });
    expect(missingQuote.ok).toBe(false);
    expect(missingQuote.error).toContain("exact quote");

    const success = useWorkspaceStore.getState().addRequirement({
      decisionKey: "content",
      status: "Confirmed",
      value: "Client supplies the menu",
      quote: "We will provide the menu.",
    });
    expect(success.ok).toBe(true);
    expect(useWorkspaceStore.getState().requirements[0]?.decisionKey).toBe("content");
  });
});
