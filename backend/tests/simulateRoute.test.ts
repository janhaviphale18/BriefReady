import type { Express } from "express";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { SimulateRequest, SimulationDraft } from "../src/schemas/index.js";

const gemini = vi.hoisted(() => ({ generateContent: vi.fn() }));

vi.mock("@google/genai", () => ({
  GoogleGenAI: class {
    models = { generateContent: gemini.generateContent };
  },
}));

const originalFetch = globalThis.fetch;
const fetchMock = vi.fn();
let app: Express;

function makeRequest(): SimulateRequest {
  return {
    decision: { id: "node_decision_booking", key: "booking", title: "Booking flow" },
    agreed: [{ id: "node_statement_contact", title: "Contact details" }],
    excluded: [{ id: "node_exclusion_payment", title: "Online payment" }],
    related: [{ id: "node_requirement_style", title: "Calm visual style" }],
  };
}

function makeDraft(): SimulationDraft {
  return {
    planA: {
      title: "Hosted booking form with a manual reply",
      deliverables: [
        { title: "Booking request form", linksTo: "Booking flow" },
        { title: "Manual reply checklist", linksTo: "Contact details" },
      ],
      dependencies: ["Contact details"],
      newDecisions: ["Who replies to booking requests?"],
      questions: ["Who replies to booking requests?"],
      risks: ["The client may reply slowly."],
      acceptance: ["A visitor can send a booking request and sees a confirmation."],
    },
    planB: {
      title: "Live slot picker with instant confirmation",
      deliverables: [
        { title: "Availability calendar", linksTo: "Booking flow" },
        { title: "Instant slot confirmation", linksTo: "Calm visual style" },
      ],
      dependencies: ["Contact details"],
      newDecisions: ["Who replies to booking requests?"],
      questions: ["Who replies to booking requests?"],
      risks: ["The client may reply slowly."],
      acceptance: ["A visitor can pick a free slot and sees an instant confirmation."],
    },
  };
}

function invalidDraft(): SimulationDraft {
  const draft = makeDraft();
  draft.planB.title = draft.planA.title;
  return draft;
}

function geminiError(status: number): Error {
  const error = new Error(JSON.stringify({ error: { code: status, status: "ERROR", message: "provider failed" } }));
  Object.assign(error, { status });
  return error;
}

function groqSuccess(content: string): Response {
  return new Response(JSON.stringify({ choices: [{ message: { content } }] }), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}

function groqError(status: number, code: string, message: string): Response {
  return new Response(JSON.stringify({ error: { message, type: "invalid_request_error", code } }), {
    status,
    headers: { "content-type": "application/json" },
  });
}

beforeAll(async () => {
  process.env.NODE_ENV = "test";
  process.env.LLM_MODE = "auto";
  process.env.GEMINI_API_KEY = "test-gemini-key";
  process.env.GROQ_API_KEY = "test-groq-key";
  process.env.GEMINI_MODEL = "gemini-test";
  process.env.GEMINI_FALLBACK_MODEL = "gemini-fallback";
  process.env.GROQ_MODEL = "groq-test";
  process.env.AI_PRIMARY_PROVIDER = "gemini";
  process.env.AI_FALLBACK_PROVIDER = "groq";
  process.env.AI_TIMEOUT_MS = "5000";
  vi.resetModules();
  const module = await import("../src/app.js");
  app = module.app;
});

beforeEach(() => {
  gemini.generateContent.mockReset();
  fetchMock.mockReset();
  globalThis.fetch = fetchMock as unknown as typeof fetch;
});

afterAll(() => {
  globalThis.fetch = originalFetch;
});

describe("POST /api/simulate with mocked providers", () => {
  it("returns two AI plans with provider metadata on a Gemini success", async () => {
    gemini.generateContent.mockResolvedValue({ text: JSON.stringify(makeDraft()) });

    const response = await request(app).post("/api/simulate").send(makeRequest());

    expect(response.status).toBe(200);
    expect(response.body.source).toBe("ai");
    expect(response.body.engine).toBe("gemini");
    expect(response.body.provider).toBe("gemini");
    expect(response.body.model).toBe("gemini-test");
    expect(response.body.attempts).toBe(1);
    expect(response.body.plans.planA.title).not.toBe(response.body.plans.planB.title);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("falls back to Groq and reports the real provider", async () => {
    gemini.generateContent.mockRejectedValue(geminiError(503));
    fetchMock.mockResolvedValue(groqSuccess(JSON.stringify(makeDraft())));

    const response = await request(app).post("/api/simulate").send(makeRequest());

    expect(response.status).toBe(200);
    expect(response.body.source).toBe("ai");
    expect(response.body.provider).toBe("groq");
    expect(response.body.model).toBe("groq-test");
    expect(response.body.attempts).toBe(2);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("retries once with the validation error and keeps the second plan", async () => {
    gemini.generateContent
      .mockResolvedValueOnce({ text: JSON.stringify(invalidDraft()) })
      .mockResolvedValueOnce({ text: JSON.stringify(makeDraft()) });

    const response = await request(app).post("/api/simulate").send(makeRequest());

    expect(response.status).toBe(200);
    expect(response.body.source).toBe("ai");
    expect(response.body.attempts).toBe(2);
    expect(gemini.generateContent).toHaveBeenCalledTimes(2);
    const second = gemini.generateContent.mock.calls[1]?.[0] as { contents: string };
    expect(second.contents).toContain("validationErrors");
    expect(second.contents).toContain("two different outcomes");
  });

  it("returns the template fallback when both validated answers break a rule", async () => {
    gemini.generateContent.mockResolvedValue({ text: JSON.stringify(invalidDraft()) });

    const response = await request(app).post("/api/simulate").send(makeRequest());

    expect(response.status).toBe(200);
    expect(response.body.source).toBe("template");
    expect(response.body.plans).toBeNull();
    expect(response.body.notice).toContain("template plans");
    expect(gemini.generateContent).toHaveBeenCalledTimes(2);
  });

  it("returns the template fallback when both providers fail", async () => {
    gemini.generateContent.mockRejectedValue(geminiError(503));
    fetchMock.mockResolvedValue(groqError(401, "invalid_api_key", "bad key"));

    const response = await request(app).post("/api/simulate").send(makeRequest());

    expect(response.status).toBe(200);
    expect(response.body.source).toBe("template");
    expect(response.body.plans).toBeNull();
    expect(response.body.engine).toBe("rules");
    expect(JSON.stringify(response.body)).not.toContain("test-gemini-key");
    expect(JSON.stringify(response.body)).not.toContain("test-groq-key");
  });

  it("rejects a request without a decision id", async () => {
    const response = await request(app).post("/api/simulate").send({ agreed: [] });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
    expect(response.body.error.keepText).toBe(true);
  });

  it("returns the template fallback in rules mode without calling a provider", async () => {
    process.env.LLM_MODE = "rules";
    vi.resetModules();
    const rulesApp = (await import("../src/app.js")).app;

    const response = await request(rulesApp).post("/api/simulate").send(makeRequest());

    expect(response.status).toBe(200);
    expect(response.body.source).toBe("template");
    expect(response.body.plans).toBeNull();
    expect(gemini.generateContent).not.toHaveBeenCalled();
    process.env.LLM_MODE = "auto";
    vi.resetModules();
  });
});
