import type { Express } from "express";
import request from "supertest";
import { beforeAll, describe, expect, it } from "vitest";

let app: Express;

beforeAll(async () => {
  process.env.NODE_ENV = "test";
  process.env.LLM_MODE = "rules";
  delete process.env.GEMINI_API_KEY;
  const module = await import("../src/app.js");
  app = module.app;
});

const demoRequest =
  "I want a modern website for my restaurant. Customers should be able to book tables soon. We will provide the menu.";

describe("API", () => {
  it("reports health without leaking a key", async () => {
    const response = await request(app).get("/api/health");
    expect(response.status).toBe(200);
    expect(response.body.ok).toBe(true);
    expect(response.body.mode).toBe("rules");
    expect(response.body.aiConfigured).toBe(false);
    expect(JSON.stringify(response.body)).not.toContain("API_KEY");
    expect(response.body.extraction).toBe("rules");
    expect(response.body.capabilities).toEqual({
      analysis: true,
      reply: true,
      scopeGraph: false,
      simulation: false,
      drift: false,
    });
  });

  it("rejects a request that is too short", async () => {
    const response = await request(app).post("/api/analyze").send({ request: "too short" });
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
    expect(response.body.error.keepText).toBe(true);
  });

  it("returns the labelled sample result for the demo sample", async () => {
    const response = await request(app).post("/api/analyze").send({ request: demoRequest });
    expect(response.status).toBe(200);
    expect(response.body.engine).toBe("rules");
    expect(response.body.saved).toBe(false);
    expect(response.body.sample).toBe(true);
    expect(response.body.notice).toContain("Sample request");
    expect(response.body.notice).not.toContain("Saved sample");
    const booking = response.body.requirements.find(
      (item: { decisionKey: string }) => item.decisionKey === "booking",
    );
    expect(booking.status).toBe("Unclear");
  });

  it("reads the demo reply into proposals", async () => {
    const reply =
      "Customers must choose a time slot. We don't need online payment. Launch by 20 January. The design might be simple.";
    const response = await request(app).post("/api/reply").send({
      request: demoRequest,
      reply,
      requirements: [
        { decisionKey: "booking", status: "Unclear", value: "A booking flow" },
        { decisionKey: "payment", status: "Missing", value: "Not decided" },
        { decisionKey: "launch", status: "Unclear", value: "A launch date" },
        { decisionKey: "style", status: "Unclear", value: "A visual direction" },
      ],
    });
    expect(response.status).toBe(200);
    expect(response.body.engine).toBe("rules");
    const keys = response.body.proposals.map((proposal: { decisionKey: string }) => proposal.decisionKey);
    expect(keys).toEqual(expect.arrayContaining(["booking", "payment", "launch", "style"]));
  });

  it("changes nothing for a bare yes", async () => {
    const response = await request(app).post("/api/reply").send({
      request: demoRequest,
      reply: "Yes, that works.",
      requirements: [{ decisionKey: "booking", status: "Unclear", value: "A booking flow" }],
    });
    expect(response.status).toBe(200);
    expect(response.body.proposals).toEqual([]);
    expect(response.body.notice).toContain("bare yes");
  });

  it("returns a safe 404", async () => {
    const response = await request(app).get("/api/nope");
    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("NOT_FOUND");
  });
});
