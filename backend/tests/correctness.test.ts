import { describe, expect, it } from "vitest";
import { extractFacts } from "../src/domain/extractFacts.js";
import { analyseRules } from "../src/domain/rules.js";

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
