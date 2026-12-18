import request from "supertest";
import { beforeAll, describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  process.env.NODE_ENV = "test";
  process.env.LLM_MODE = "rules";
  delete process.env.GEMINI_API_KEY;
  delete process.env.GROQ_API_KEY;
});

let app: import("express").Express;

beforeAll(async () => {
  const { createApp } = await import("../src/app.js");
  app = createApp();
});

describe("simulate route in rules mode", () => {
  const context = {
    decision: { id: "node-booking", key: "booking", title: "Booking flow", question: "How should bookings work?" },
    agreed: [{ id: "node-content", title: "Content supplied by client" }],
    excluded: [{ id: "node-payment", title: "Online payment" }],
    related: [{ id: "node-launch", title: "Launch timing" }],
  };

  it("returns labelled template plans and never claims an AI result", async () => {
    const response = await request(app).post("/api/simulate").send(context).expect(200);
    expect(response.body.source).toBe("template");
    expect(response.body.engine).toBe("rules");
    expect(response.body.provider).toBe("rules");
    expect(response.body.plans.planA.title).not.toBe(response.body.plans.planB.title);
    expect(response.body.plans.planA.deliverables.length).toBeGreaterThan(0);
    expect(response.body.plans.planB.deliverables.length).toBeGreaterThan(0);
    expect(response.body.notice).toMatch(/template/i);
    const links = [
      ...response.body.plans.planA.deliverables.map((item: { linksTo: string }) => item.linksTo),
      ...response.body.plans.planB.deliverables.map((item: { linksTo: string }) => item.linksTo),
    ];
    expect(links.every((link: string) => link === "Booking flow")).toBe(true);
    for (const plan of [response.body.plans.planA, response.body.plans.planB]) {
      expect(JSON.stringify(plan)).not.toMatch(/[£$€]\s*\d|\b\d+\s*(hours?|days?|weeks?)\b/i);
    }
  });

  it("rejects an invalid simulate request", async () => {
    const response = await request(app).post("/api/simulate").send({ decision: { id: "", title: "" } }).expect(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
  });
});

describe("unknown route", () => {
  it("returns a structured not found error", async () => {
    const response = await request(app).get("/api/unknown").expect(404);
    expect(response.body.error.code).toBe("NOT_FOUND");
  });
});
