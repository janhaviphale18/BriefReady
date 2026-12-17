import { describe, expect, it } from "vitest";
import { extractFacts } from "../src/domain/extractFacts.js";
import { analyseRules, readReplyDetails } from "../src/domain/rules.js";

const bakery =
  "We need a new website for our bakery. People should be able to order cakes online for collection. We also want a gallery and a page about us. The site should launch in March.";

const pottery =
  "We run a pottery studio and need a website. We want people to book classes online and see our workshop timetable. We will send photos of the studio and our class descriptions. We are not sure whether we want a shop yet. Launch is planned for 15 March. We already own the domain potterybarn.co.uk and will host it ourselves.";

function factIn(text: string, key: string) {
  return extractFacts(text).find((fact) => fact.key === key);
}

describe("bakery fixture", () => {
  it("extracts separate ordering, collection, pages and launch facts", () => {
    expect(factIn(bakery, "ordering")).toMatchObject({
      status: "Confirmed",
      value: "Online ordering",
    });
    expect(factIn(bakery, "delivery")).toMatchObject({
      status: "Confirmed",
      value: "Collection only",
    });
    const pages = factIn(bakery, "pages");
    expect(pages?.status).toBe("Confirmed");
    expect(pages?.value).toContain("About");
    expect(pages?.value).toContain("Gallery");
    expect(factIn(bakery, "launch")).toMatchObject({
      status: "Confirmed",
      value: "Launch in March",
    });
    expect(factIn(bakery, "onlinePayment")?.status).not.toBe("Confirmed");
  });

  it("keeps requirement values human-readable with supported facts", () => {
    const result = analyseRules(bakery);
    const byKey = new Map(result.requirements.map((item) => [item.decisionKey, item]));
    expect(byKey.get("ordering")).toMatchObject({ status: "Confirmed", value: "Online ordering" });
    expect(byKey.get("pages")?.value).toContain("Gallery");
    expect(byKey.get("launch")?.value).toBe("Launch in March");
    const used = result.facts.filter((fact) => fact.status !== "Missing");
    expect(used.every((fact) => fact.support === "supported")).toBe(true);
    expect(used.every((fact) => fact.title && !/[a-z][A-Z]/.test(fact.title))).toBe(true);
  });
});

describe("pottery studio fixture", () => {
  it("separates class booking, timetable, class descriptions, photos and shop", () => {
    expect(factIn(pottery, "booking")).toMatchObject({
      status: "Confirmed",
      value: "Online class booking",
    });
    expect(factIn(pottery, "classSchedule")).toMatchObject({
      status: "Confirmed",
      value: "Workshop timetable",
    });
    expect(factIn(pottery, "classDescriptions")).toMatchObject({
      status: "Confirmed",
      value: "Client supplies the class descriptions",
    });
    expect(factIn(pottery, "content")).toMatchObject({
      status: "Confirmed",
      value: "Client supplies the photos",
    });
    expect(factIn(pottery, "shop")).toMatchObject({ status: "Unclear" });
  });

  it("separates the launch date, domain ownership and hosting", () => {
    expect(factIn(pottery, "launch")).toMatchObject({
      status: "Confirmed",
      value: "Launch on 15 March",
      normalised: "15 March",
    });
    expect(factIn(pottery, "domain")).toMatchObject({
      status: "Confirmed",
      value: "Client owns the domain",
    });
    expect(factIn(pottery, "hosting")).toMatchObject({
      status: "Confirmed",
      value: "Hosting handled by the client",
    });
    const result = analyseRules(pottery);
    const hosting = result.facts.filter((fact) => fact.key === "hosting" || fact.key === "domain");
    expect(hosting.every((fact) => fact.support === "supported")).toBe(true);
    expect(result.requirements.find((item) => item.decisionKey === "launch")?.value).toBe(
      "Launch on 15 March",
    );
  });
});

describe("scoped reply reconciliation", () => {
  it("blocks only the excluded decision and still reads separate topics", () => {
    const result = readReplyDetails("We need online ordering and online payment.", [], {
      facts: [{ key: "ordering", status: "Excluded", value: "No online ordering" }],
      exclusions: [{ key: "ordering", title: "Ordering flow" }],
    });
    expect(result.scopeChanges.map((change) => change.key)).toEqual(["onlinePayment"]);
    expect(result.openItems[0]).toMatchObject({ key: "ordering", kind: "exclusion_conflict" });
  });

  it("reports a deposit against an excluded online payment as one contradiction", () => {
    const result = readReplyDetails("We'll take an online deposit.", [], {
      facts: [
        {
          key: "onlinePayment",
          status: "Excluded",
          value: "No online payment",
          quote: "We don't need online payment.",
        },
      ],
    });
    expect(result.scopeChanges).toHaveLength(1);
    expect(result.scopeChanges[0]).toMatchObject({
      key: "onlinePayment",
      kind: "contradiction",
      conflict: true,
      previousQuote: "We don't need online payment.",
      support: "supported",
    });
  });

  it("treats a moved launch date as a refinement without a conflict", () => {
    const result = readReplyDetails("Launch by 15 March.", [], {
      facts: [
        {
          key: "launch",
          status: "Confirmed",
          value: "Launch in March",
          quote: "The site should launch in March.",
        },
      ],
    });
    expect(result.scopeChanges[0]).toMatchObject({
      key: "launch",
      kind: "modification",
      conflict: false,
      refinement: true,
      after: { status: "Confirmed", value: "Launch by 15 March" },
    });
    expect(result.scopeChanges[0]?.warnings).toEqual([]);
  });

  it("suppresses a repeated confirmed fact", () => {
    const result = readReplyDetails("The site should launch in March.", [], {
      facts: [
        {
          key: "launch",
          status: "Confirmed",
          value: "Launch in March",
          quote: "The site should launch in March.",
        },
      ],
    });
    expect(result.scopeChanges).toEqual([]);
  });

  it("asks for clarification when a decision is named without its outcome", () => {
    const result = readReplyDetails("We've decided the ordering flow.", [], {
      facts: [{ key: "ordering", status: "Unclear", value: "Online ordering, still undecided" }],
    });
    expect(result.scopeChanges).toEqual([]);
    expect(result.openItems[0]).toMatchObject({ key: "ordering", kind: "clarification" });
  });

  it("defers only the mentioned topic", () => {
    const result = readReplyDetails("We'll decide the booking flow later.", [], {
      facts: [
        { key: "booking", status: "Unclear", value: "A booking flow, enquiry or live slots" },
        { key: "launch", status: "Missing", value: "Not decided" },
      ],
    });
    expect(result.scopeChanges).toHaveLength(1);
    expect(result.scopeChanges[0]).toMatchObject({
      key: "booking",
      kind: "deferral",
      after: { status: "Deferred" },
    });
    expect(result.openItems.some((item) => item.key === "booking" && item.kind === "deferred")).toBe(
      true,
    );
  });

  it("keeps a bare thank-you as no change", () => {
    const result = readReplyDetails("Thanks, that works.", [], {
      facts: [{ key: "ordering", status: "Missing", value: "Not decided" }],
    });
    expect(result.scopeChanges).toEqual([]);
    expect(result.openItems.some((item) => item.kind === "missing")).toBe(true);
  });
});
