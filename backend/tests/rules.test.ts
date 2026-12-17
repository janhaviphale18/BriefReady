import { describe, expect, it } from "vitest";
import { analyseRules, detectVagueTerms, readReplyRules } from "../src/domain/rules.js";
import { isBareAffirmation } from "../src/validators/proposal.js";

const demoRequest =
  "I want a modern website for my restaurant. Customers should be able to book tables soon. We will provide the menu.";

const demoReply =
  "Customers must choose a time slot. We don't need online payment. Launch by 20 January. The design might be simple.";

function statusOf(
  requirements: Array<{ decisionKey: string; status: string }>,
  key: string,
): string | undefined {
  return requirements.find((requirement) => requirement.decisionKey === key)?.status;
}

describe("rules analysis", () => {
  it("matches the required restaurant demo statuses", () => {
    const result = analyseRules(demoRequest);
    expect(statusOf(result.requirements, "booking")).toBe("Unclear");
    expect(statusOf(result.requirements, "style")).toBe("Confirmed");
    expect(statusOf(result.requirements, "launch")).toBe("Unclear");
    expect(statusOf(result.requirements, "content")).toBe("Confirmed");
    expect(statusOf(result.requirements, "payment")).toBe("Missing");
    expect(statusOf(result.requirements, "pages")).toBe("Missing");
    expect(statusOf(result.requirements, "finishLine")).toBe("Missing");
  });

  it("keeps every quote inside the original request", () => {
    const result = analyseRules(demoRequest);
    for (const requirement of result.requirements) {
      if (requirement.quote) expect(demoRequest).toContain(requirement.quote);
    }
  });

  it("finds vague words with plain explanations", () => {
    const terms = detectVagueTerms(demoRequest);
    expect(terms.map((term) => term.phrase.toLowerCase())).toEqual(expect.arrayContaining(["soon", "modern"]));
    expect(terms.every((term) => term.explanation.length > 10)).toBe(true);
  });

  it("offers forks only for open decisions", () => {
    const result = analyseRules(demoRequest);
    const open = new Set(
      result.requirements
        .filter((requirement) => requirement.status === "Unclear" || requirement.status === "Missing")
        .map((requirement) => requirement.decisionKey),
    );
    expect(result.forks.length).toBeGreaterThan(0);
    for (const fork of result.forks) {
      expect(open.has(fork.decisionKey)).toBe(true);
      expect(fork.options).toHaveLength(2);
      expect(fork.options[0]?.id).toBe("a");
      expect(fork.options[1]?.id).toBe("b");
    }
  });

  it("does not add booking or ordering when irrelevant", () => {
    const result = analyseRules("We need a five page website for a law firm. Launch by 4 March.");
    expect(statusOf(result.requirements, "booking")).toBeUndefined();
    expect(statusOf(result.requirements, "ordering")).toBeUndefined();
    expect(statusOf(result.requirements, "cancellation")).toBeUndefined();
    expect(statusOf(result.requirements, "pages")).toBe("Confirmed");
    expect(statusOf(result.requirements, "launch")).toBe("Confirmed");
  });
});

describe("rules reply reading", () => {
  it("reads the required demo reply", () => {
    const before = analyseRules(demoRequest).requirements;
    const proposals = readReplyRules(
      demoReply,
      before.map(({ decisionKey, status, value }) => ({ decisionKey, status, value })),
    );
    const byKey = new Map(proposals.map((proposal) => [proposal.decisionKey, proposal]));
    expect(byKey.get("booking")?.after.status).toBe("Confirmed");
    expect(byKey.get("payment")?.after.status).toBe("Excluded");
    expect(byKey.get("launch")?.after.status).toBe("Confirmed");
    expect(byKey.get("style")?.after.status).toBe("Unclear");
    for (const proposal of proposals) expect(demoReply).toContain(proposal.quote);
  });

  it("records a rejection and confirms five pages", () => {
    const proposals = readReplyRules("No, we need five pages.", []);
    expect(proposals).toHaveLength(1);
    expect(proposals[0]?.decisionKey).toBe("pages");
    expect(proposals[0]?.after.status).toBe("Confirmed");
    expect(proposals[0]?.after.value).toBe("Five pages");
    expect(proposals[0]?.rejectedPrior).toBe(true);
  });

  it("treats a bare yes as no change", () => {
    expect(isBareAffirmation("Yes, that works.")).toBe(true);
    const proposals = readReplyRules("Yes, that works.", []);
    expect(proposals).toEqual([]);
  });

  it("adds payment integration as a new requirement", () => {
    const proposals = readReplyRules("We also need payment integration.", [
      { decisionKey: "payment", status: "Missing", value: "Not decided" },
    ]);
    expect(proposals[0]?.decisionKey).toBe("payment");
    expect(proposals[0]?.after.status).toBe("Confirmed");
    expect(proposals[0]?.before.status).toBe("Missing");
  });

  it("excludes payment and keeps maybe open", () => {
    const excluded = readReplyRules("We don't need online payment.", []);
    expect(excluded[0]?.after.status).toBe("Excluded");
    const maybe = readReplyRules("Maybe payments later.", []);
    expect(maybe[0]?.after.status).toBe("Unclear");
    expect(maybe[0]?.followUp).toBeTruthy();
  });

  it("flags a conflict instead of overwriting", () => {
    const proposals = readReplyRules("We don't need online payment.", [
      { decisionKey: "payment", status: "Confirmed", value: "Online payment" },
    ]);
    expect(proposals[0]?.conflict).toBe(true);
    expect(proposals[0]?.warnings.join(" ")).toContain("conflicts");
  });
});
