import type { Express } from "express";
import request from "supertest";
import { beforeAll, describe, expect, it } from "vitest";

const bakery =
  "We need a new website for our bakery. People should be able to order cakes online for collection. We also want a gallery and a page about us. The site should launch in March.";

const pottery =
  "We run a pottery studio and need a website. We want people to book classes online and see our workshop timetable. We will send photos of the studio and our class descriptions. We are not sure whether we want a shop yet. Launch is planned for 15 March. We already own the domain potterybarn.co.uk and will host it ourselves.";

interface ApiFact {
  key: string;
  decisionKey: string;
  title: string;
  status: string;
  value: string;
  quote: string;
  normalised?: string;
}

interface ApiRequirement {
  decisionKey: string;
  status: string;
  value: string;
}

let app: Express;

beforeAll(async () => {
  process.env.NODE_ENV = "test";
  process.env.LLM_MODE = "rules";
  delete process.env.GEMINI_API_KEY;
  delete process.env.GROQ_API_KEY;
  const module = await import("../src/app.js");
  app = module.app;
});

async function analyze(text: string) {
  const response = await request(app).post("/api/analyze").send({ request: text });
  expect(response.status).toBe(200);
  return response.body as {
    engine: string;
    sample: boolean;
    facts: ApiFact[];
    requirements: ApiRequirement[];
  };
}

function replyBody(text: string, analysis: Awaited<ReturnType<typeof analyze>>, reply: string) {
  return {
    request: text,
    reply,
    requirements: analysis.requirements.map((item) => ({
      decisionKey: item.decisionKey,
      status: item.status,
      value: item.value,
    })),
    context: {
      facts: analysis.facts.map((fact) => ({
        key: fact.key,
        decisionKey: fact.decisionKey,
        title: fact.title,
        status: fact.status,
        value: fact.value,
        quote: fact.quote,
        ...(fact.normalised ? { normalised: fact.normalised } : {}),
      })),
    },
  };
}

describe("rules-mode routes with the bakery fixture", () => {
  it("returns atomic, quote-backed facts for ordering, collection, pages and launch", async () => {
    const analysis = await analyze(bakery);
    expect(analysis.engine).toBe("rules");
    expect(analysis.sample).toBe(true);
    const fact = (key: string) => analysis.facts.find((item) => item.key === key);
    expect(fact("ordering")).toMatchObject({ status: "Confirmed", value: "Online ordering" });
    expect(fact("delivery")).toMatchObject({ status: "Confirmed", value: "Collection only" });
    expect(fact("pages")?.value).toContain("Gallery");
    expect(fact("pages")?.value).toContain("About");
    expect(fact("launch")).toMatchObject({
      status: "Confirmed",
      value: "Launch in March",
      normalised: "March",
    });
    expect(fact("onlinePayment")?.status).not.toBe("Confirmed");
    for (const item of analysis.facts.filter((entry) => entry.status !== "Missing")) {
      expect(bakery).toContain(item.quote);
    }
  });

  it("reconciles a moved launch date as a refinement proposal", async () => {
    const analysis = await analyze(bakery);
    const response = await request(app)
      .post("/api/reply")
      .send(replyBody(bakery, analysis, "The site should launch in April."));
    expect(response.status).toBe(200);
    expect(response.body.engine).toBe("rules");
    expect(response.body.scopeChanges).toEqual([
      expect.objectContaining({
        key: "launch",
        kind: "modification",
        refinement: true,
        conflict: false,
        after: { status: "Confirmed", value: "Launch in April" },
      }),
    ]);
    expect(response.body.proposals).toEqual([
      expect.objectContaining({ decisionKey: "launch", refinement: true, conflict: false, warnings: [] }),
    ]);
  });
});

describe("rules-mode routes with the pottery studio fixture", () => {
  it("separates booking, timetable, descriptions, domain, hosting and an unclear shop", async () => {
    const analysis = await analyze(pottery);
    expect(analysis.engine).toBe("rules");
    expect(analysis.sample).toBe(true);
    const fact = (key: string) => analysis.facts.find((item) => item.key === key);
    expect(fact("booking")).toMatchObject({ status: "Confirmed", value: "Online class booking" });
    expect(fact("classSchedule")).toMatchObject({
      status: "Confirmed",
      value: "Workshop timetable",
    });
    expect(fact("classDescriptions")).toMatchObject({
      status: "Confirmed",
      value: "Client supplies the class descriptions",
    });
    expect(fact("content")).toMatchObject({ status: "Confirmed", value: "Client supplies the photos" });
    expect(fact("launch")).toMatchObject({
      status: "Confirmed",
      value: "Launch on 15 March",
      normalised: "15 March",
    });
    expect(fact("domain")).toMatchObject({ status: "Confirmed", value: "Client owns the domain" });
    expect(fact("hosting")).toMatchObject({ status: "Confirmed", value: "Hosting handled by the client" });
    expect(fact("shop")).toMatchObject({ status: "Unclear", value: "Online shop not decided" });
    for (const item of analysis.facts.filter((entry) => entry.status !== "Missing")) {
      expect(pottery).toContain(item.quote);
    }
  });

  it("reconciles a shop reply against shop and suppresses a repeated launch date", async () => {
    const analysis = await analyze(pottery);
    const shopReply = await request(app)
      .post("/api/reply")
      .send(replyBody(pottery, analysis, "We do want a shop for a few small pieces."));
    expect(shopReply.status).toBe(200);
    expect(shopReply.body.scopeChanges).toEqual([
      expect.objectContaining({
        key: "shop",
        title: "Online shop",
        kind: "modification",
        before: expect.objectContaining({ status: "Unclear" }),
        after: expect.objectContaining({ status: "Confirmed", value: "Online shop" }),
        support: "supported",
      }),
    ]);
    expect(shopReply.body.scopeChanges.some((change: { key: string }) => change.key === "ordering")).toBe(
      false,
    );
    expect(shopReply.body.proposals).toHaveLength(1);
    expect(shopReply.body.proposals[0].decisionKey).toBe("ordering");
    expect(shopReply.body.proposals[0].after).toEqual(shopReply.body.scopeChanges[0].after);

    const repeated = await request(app)
      .post("/api/reply")
      .send(replyBody(pottery, analysis, "Launch by 15 March."));
    expect(repeated.status).toBe(200);
    expect(repeated.body.scopeChanges).toEqual([]);
    expect(repeated.body.proposals).toEqual([]);

    const moved = await request(app)
      .post("/api/reply")
      .send(replyBody(pottery, analysis, "Launch by 20 March."));
    expect(moved.status).toBe(200);
    expect(moved.body.scopeChanges).toEqual([
      expect.objectContaining({
        key: "launch",
        kind: "modification",
        refinement: true,
        after: expect.objectContaining({ status: "Confirmed", value: "Launch by 20 March" }),
      }),
    ]);
  });
});
