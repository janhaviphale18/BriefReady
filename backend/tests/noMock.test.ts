import type { Express } from "express";
import request from "supertest";
import { beforeAll, describe, expect, it } from "vitest";

let app: Express;

const demoRequest =
  "I want a modern website for my restaurant. Customers should be able to book tables soon. We will provide the menu.";

beforeAll(async () => {
  process.env.NODE_ENV = "test";
  process.env.LLM_MODE = "gemini";
  delete process.env.GEMINI_API_KEY;
  delete process.env.GROQ_API_KEY;
  const module = await import("../src/app.js");
  app = module.app;
});

describe("no-mock AI behaviour", () => {
  it("reports no live provider without leaking key names or values", async () => {
    const response = await request(app).get("/api/health");
    expect(response.status).toBe(200);
    expect(response.body.aiConfigured).toBe(true);
    expect(response.body.mode).toBe("gemini");
    expect(response.body.providers.gemini.configured).toBe(false);
    expect(response.body.providers.groq.configured).toBe(false);
    expect(JSON.stringify(response.body)).not.toContain("API_KEY");
  });

  it("returns AI_UNAVAILABLE for the demo sample instead of a saved sample", async () => {
    const response = await request(app).post("/api/analyze").send({ request: demoRequest });
    expect(response.status).toBe(503);
    expect(response.body.error.code).toBe("AI_UNAVAILABLE");
    expect(response.body.error.keepText).toBe(true);
    expect(response.body.engine).toBeUndefined();
    expect(response.body.requirements).toBeUndefined();
    expect(response.body.saved).toBeUndefined();
    expect(JSON.stringify(response.body)).not.toContain("Saved sample");
  });

  it("returns AI_UNAVAILABLE for reply reading instead of a rules result", async () => {
    const response = await request(app).post("/api/reply").send({
      request: demoRequest,
      reply: "Customers must choose a time slot.",
      requirements: [{ decisionKey: "booking", status: "Unclear", value: "A booking flow" }],
    });
    expect(response.status).toBe(503);
    expect(response.body.error.code).toBe("AI_UNAVAILABLE");
    expect(response.body.engine).toBeUndefined();
    expect(response.body.proposals).toBeUndefined();
  });
});
