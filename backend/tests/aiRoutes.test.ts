import type { Express } from "express";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const gemini = vi.hoisted(() => ({ generateContent: vi.fn() }));

vi.mock("@google/genai", () => ({
  GoogleGenAI: class {
    models = { generateContent: gemini.generateContent };
  },
}));

const originalFetch = globalThis.fetch;
const fetchMock = vi.fn();
let app: Express;

const demoRequest =
  "I want a modern website for my restaurant. Customers should be able to book tables soon. We will provide the menu.";

const emptyAnalysis = JSON.stringify({ requirements: [], vagueTerms: [], forks: [] });

function geminiError(status: number, message = "provider failed"): Error {
  const error = new Error(JSON.stringify({ error: { code: status, status: "ERROR", message } }));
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

describe("AI route integration with mocked providers", () => {
  it("returns Gemini metadata and content on a primary success", async () => {
    gemini.generateContent.mockResolvedValue({ text: emptyAnalysis });

    const response = await request(app).post("/api/analyze").send({ request: demoRequest });

    expect(response.status).toBe(200);
    expect(response.body.engine).toBe("gemini");
    expect(response.body.provider).toBe("gemini");
    expect(response.body.model).toBe("gemini-test");
    expect(response.body.attempts).toBe(1);
    expect(response.body.saved).toBe(false);
    expect(Array.isArray(response.body.requirements)).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("falls back to Groq and reports the real provider", async () => {
    gemini.generateContent.mockRejectedValue(geminiError(503));
    fetchMock.mockResolvedValue(groqSuccess(emptyAnalysis));

    const response = await request(app).post("/api/analyze").send({ request: demoRequest });

    expect(response.status).toBe(200);
    expect(response.body.engine).toBe("groq");
    expect(response.body.provider).toBe("groq");
    expect(response.body.model).toBe("groq-test");
    expect(response.body.attempts).toBe(2);
    expect(response.body.saved).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.groq.com/openai/v1/chat/completions");
    const body = JSON.parse(String(init.body)) as {
      model: string;
      response_format: { type: string; json_schema: { schema: unknown } };
      messages: Array<{ role: string; content: string }>;
    };
    expect(body.model).toBe("groq-test");
    expect(body.response_format.type).toBe("json_schema");
    expect(body.messages[0]?.role).toBe("system");
    expect(body.messages[1]?.role).toBe("user");

    const serialized = JSON.stringify(response.body);
    expect(serialized).not.toContain("test-groq-key");
    expect(serialized).not.toContain("authorization");
  });

  it("retries Groq when its structured output fails validation", async () => {
    gemini.generateContent.mockRejectedValue(geminiError(503));
    fetchMock
      .mockResolvedValueOnce(groqError(400, "json_validate_failed", "Generated JSON does not match schema"))
      .mockResolvedValueOnce(groqSuccess(emptyAnalysis));

    const response = await request(app).post("/api/analyze").send({ request: demoRequest });

    expect(response.status).toBe(200);
    expect(response.body.provider).toBe("groq");
    expect(response.body.attempts).toBe(3);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("reports the effective provider order without exposing keys", async () => {
    const response = await request(app).get("/api/health");

    expect(response.status).toBe(200);
    expect(response.body.mode).toBe("gemini");
    expect(response.body.provider).toBe("gemini");
    expect(response.body.fallbackProvider).toBe("groq");
    expect(response.body.attemptOrder).toEqual([
      { provider: "gemini", model: "gemini-test" },
      { provider: "groq", model: "groq-test" },
    ]);
    expect(JSON.stringify(response.body)).not.toContain("test-gemini-key");
    expect(JSON.stringify(response.body)).not.toContain("test-groq-key");
  });

  it("falls back on a rate-limited Gemini response", async () => {
    gemini.generateContent.mockRejectedValue(geminiError(429));
    fetchMock.mockResolvedValue(groqSuccess(emptyAnalysis));

    const response = await request(app).post("/api/analyze").send({ request: demoRequest });

    expect(response.status).toBe(200);
    expect(response.body.provider).toBe("groq");
    expect(response.body.attempts).toBe(2);
  });

  it("returns AI_UNAVAILABLE when both providers fail, even for the demo sample", async () => {
    gemini.generateContent.mockRejectedValue(geminiError(401, "bad key"));
    fetchMock.mockResolvedValue(groqError(401, "invalid_api_key", "bad key"));

    const response = await request(app).post("/api/analyze").send({ request: demoRequest });

    expect(response.status).toBe(503);
    expect(response.body.error.code).toBe("AI_UNAVAILABLE");
    expect(response.body.error.keepText).toBe(true);
    expect(response.body.requirements).toBeUndefined();
    expect(response.body.saved).toBeUndefined();
    expect(JSON.stringify(response.body)).not.toContain("Saved sample");
  });

  it("reads a client reply through Gemini and keeps provider metadata", async () => {
    gemini.generateContent.mockResolvedValue({
      text: JSON.stringify({
        proposals: [
          {
            decisionKey: "booking",
            status: "Confirmed",
            value: "Customers choose a live time slot",
            quote: "Customers must choose a time slot.",
            reason: "The client states the outcome.",
          },
        ],
      }),
    });

    const response = await request(app).post("/api/reply").send({
      request: demoRequest,
      reply: "Customers must choose a time slot.",
      requirements: [{ decisionKey: "booking", status: "Unclear", value: "A booking flow" }],
    });

    expect(response.status).toBe(200);
    expect(response.body.engine).toBe("gemini");
    expect(response.body.provider).toBe("gemini");
    expect(response.body.attempts).toBe(1);
    expect(response.body.proposals).toHaveLength(1);
    expect(response.body.proposals[0].decisionKey).toBe("booking");
    expect(response.body.proposals[0].source).toBe("gemini");
  });

  it("carries exclusion conflicts and deferrals from LLM facts into open items", async () => {
    const reply = "We need online ordering. We'll decide the booking flow later.";
    gemini.generateContent.mockResolvedValue({
      text: JSON.stringify({
        proposals: [],
        facts: [
          {
            key: "ordering",
            decisionKey: "ordering",
            title: "Ordering flow",
            status: "Confirmed",
            value: "Online ordering",
            quote: "We need online ordering.",
            reason: "The reply asks for online ordering.",
          },
          {
            key: "booking",
            decisionKey: "booking",
            title: "Booking flow",
            status: "Deferred",
            value: "Booking flow deferred",
            quote: "We'll decide the booking flow later.",
            reason: "The reply postpones booking.",
          },
        ],
      }),
    });

    const response = await request(app).post("/api/reply").send({
      request: demoRequest,
      reply,
      requirements: [],
      context: { exclusions: [{ key: "ordering", title: "Ordering flow" }] },
    });

    expect(response.status).toBe(200);
    expect(response.body.openItems).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ key: "ordering", kind: "exclusion_conflict" }),
        expect.objectContaining({ key: "booking", kind: "deferred", status: "Deferred" }),
      ]),
    );
  });
});
