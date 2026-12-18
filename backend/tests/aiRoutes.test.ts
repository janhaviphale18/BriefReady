import request from "supertest";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  process.env.NODE_ENV = "test";
  process.env.LLM_MODE = "gemini";
  process.env.GEMINI_API_KEY = "test-gemini-key";
  process.env.GEMINI_MODEL = "gemini-test";
  process.env.AI_PRIMARY_PROVIDER = "gemini";
  process.env.AI_FALLBACK_PROVIDER = "groq";
  delete process.env.GROQ_API_KEY;
});

vi.mock("../src/llm/client.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../src/llm/client.js")>();
  return { ...actual, generateJson: vi.fn() };
});

const { generateJson, LlmUnavailableError } = await import("../src/llm/client.js");
const { createApp } = await import("../src/app.js");
const mockedGenerate = vi.mocked(generateJson);
const app = createApp();

const sampleRequest =
  "I want a modern website for my restaurant. Customers should be able to book tables soon. We will provide the menu.";

function result<T>(data: T, overrides: Partial<{ provider: "gemini" | "groq"; attempts: number }> = {}) {
  return {
    data,
    engine: "gemini" as const,
    provider: "gemini" as const,
    model: "gemini-test",
    attempts: 1,
    diagnostics: [],
    ...overrides,
  };
}

function fail() {
  return new LlmUnavailableError("No AI provider returned usable JSON.", 2, []);
}

beforeAll(() => {
  expect(mockedGenerate).toBeDefined();
});

beforeEach(() => {
  mockedGenerate.mockReset();
});

describe("analyze route in AI mode", () => {
  it("uses only the model claims and guards quotes, titles and hedged wording", async () => {
    mockedGenerate.mockResolvedValue(
      result({
        claims: [
          {
            category: "content",
            title: "Client supplies menu",
            quote: "We will provide the menu.",
            status: "stated",
            scope: "first_version",
            value: "Client supplies menu",
            reason: "Client said so.",
          },
          { category: "launch", title: "Launch date", quote: "not in the source text", status: "stated", scope: "first_version", value: "Soon", reason: "" },
          { category: "style", title: "visualStyle", quote: "I want a modern website for my restaurant.", status: "stated", scope: "first_version", value: "Modern", reason: "" },
        ],
      }),
    );
    const response = await request(app).post("/api/analyze").send({ request: sampleRequest }).expect(200);
    expect(response.body.engine).toBe("gemini");
    expect(response.body.provider).toBe("gemini");
    expect(response.body.model).toBe("gemini-test");
    expect(response.body.attempts).toBe(1);
    expect(response.body.claims).toHaveLength(2);
    const content = response.body.claims[0];
    expect(content.quote).toBe("We will provide the menu.");
    expect(sampleRequest.slice(content.start, content.end)).toBe(content.quote);
    expect(content.status).toBe("stated");
    const style = response.body.claims[1];
    expect(style.title).toBe("Style");
    expect(style.status).toBe("open");
    expect(response.body.warnings.length).toBe(2);
    expect(response.body.notice).toContain("claim guards applied");
  });

  it("returns 503 without falling back to rules when providers fail", async () => {
    mockedGenerate.mockRejectedValue(fail());
    const response = await request(app).post("/api/analyze").send({ request: sampleRequest }).expect(503);
    expect(response.body.error.code).toBe("AI_UNAVAILABLE");
    expect(response.body.error.keepText).toBe(true);
  });

  it("rejects a too-short request before calling the provider", async () => {
    await request(app).post("/api/analyze").send({ request: "short" }).expect(400);
    expect(mockedGenerate).not.toHaveBeenCalled();
  });
});

describe("verify route in AI mode", () => {
  const claims = [
    { id: "content", title: "Content", value: "Menu", category: "content", quote: "We will provide the menu." },
    { id: "booking", title: "Booking", value: "Book tables", category: "booking", quote: "Customers should be able to book tables soon." },
  ];

  it("returns one checked verdict per claim and flags a missing verdict", async () => {
    mockedGenerate.mockResolvedValue(
      result({
        results: [{ id: "content", support: "yes", uncovered: "", reason: "Quote names the menu." }],
      }),
    );
    const response = await request(app).post("/api/verify").send({ request: sampleRequest, claims }).expect(200);
    expect(response.body.checked).toBe(true);
    expect(response.body.model).toBe("gemini-test");
    expect(response.body.results[0]).toEqual({ id: "content", support: "yes", uncovered: "", reason: "Quote names the menu." });
    expect(response.body.results[1].support).toBe("partly");
    expect(response.body.results[1].reason).toContain("did not cover");
  });

  it("returns 503 when the verifier is unavailable", async () => {
    mockedGenerate.mockRejectedValue(fail());
    const response = await request(app).post("/api/verify").send({ request: sampleRequest, claims }).expect(503);
    expect(response.body.error.code).toBe("AI_UNAVAILABLE");
  });
});

describe("reply route in AI mode", () => {
  const nodes = [
    { id: "node-booking", type: "decision", title: "Booking flow", detail: "Booking approach not decided", status: "open", category: "booking", quote: "Customers should be able to book tables soon." },
    { id: "node-content", type: "decision", title: "Content supplied by client", detail: "Client supplies the menu", status: "stated", category: "content" },
  ];
  const reply = "Customers must choose a time slot. We will also add a gallery.";

  it("builds patches from the model target with real before state and located quotes", async () => {
    mockedGenerate.mockResolvedValue(
      result({
        patches: [
          { target: "node-booking", category: "booking", value: "Customers choose a time slot", quote: "Customers must choose a time slot.", status: "stated", scope: "first_version", reason: "Client chose slots." },
          { target: "new", category: "pages", title: "Gallery page", value: "Gallery", quote: "We will also add a gallery.", status: "stated", scope: "first_version" },
          { target: "new", category: "other", title: "Ghost", value: "Ghost", quote: "Not in the reply.", status: "stated" },
          { target: "new", category: "other", title: "Empty quote", value: "Nothing", quote: "" },
        ],
      }),
    );
    const response = await request(app).post("/api/reply").send({ request: sampleRequest, reply, nodes, messages: [] }).expect(200);
    expect(response.body.provider).toBe("gemini");
    expect(response.body.model).toBe("gemini-test");
    expect(response.body.attempts).toBe(1);
    expect(response.body.patches).toHaveLength(2);
    const booking = response.body.patches[0];
    expect(booking.targetNodeId).toBe("node-booking");
    expect(booking.kind).toBe("modification");
    expect(booking.before).toEqual({ status: "open", value: "Booking approach not decided", title: "Booking flow" });
    expect(booking.quote).toBe("Customers must choose a time slot.");
    expect(reply.slice(booking.start, booking.end)).toBe(booking.quote);
    expect(booking.after.status).toBe("stated");
    const gallery = response.body.patches[1];
    expect(gallery.targetNodeId).toBeNull();
    expect(gallery.kind).toBe("addition");
    expect(gallery.title).toBe("Gallery page");
    expect(response.body.notice).toBe("");
  });

  it("dedupes two patches for the same target and keeps the last", async () => {
    mockedGenerate.mockResolvedValue(
      result({
        patches: [
          { target: "node-booking", value: "First version", quote: "Customers must choose a time slot.", status: "stated" },
          { target: "node-booking", value: "Second version", quote: "Customers must choose a time slot.", status: "stated" },
        ],
      }),
    );
    const response = await request(app).post("/api/reply").send({ request: sampleRequest, reply, nodes, messages: [] }).expect(200);
    expect(response.body.patches).toHaveLength(1);
    expect(response.body.patches[0].after.value).toBe("Second version");
  });

  it("surfaces reconfirmation, no-change and rejected prior replies without inventing changes", async () => {
    mockedGenerate.mockResolvedValueOnce(
      result({ patches: [{ target: "node-booking", value: "Booking approach not decided", quote: "Booking approach not decided.", status: "open" }] }),
    );
    const sameReply = "Booking approach not decided.";
    const reconfirm = await request(app).post("/api/reply").send({ request: sampleRequest, reply: sameReply, nodes, messages: [] }).expect(200);
    expect(reconfirm.body.patches[0].kind).toBe("reconfirmation");
    expect(reconfirm.body.notice).toContain("No scope change");

    mockedGenerate.mockResolvedValueOnce(result({ patches: [] }));
    const none = await request(app).post("/api/reply").send({ request: sampleRequest, reply, nodes, messages: [] }).expect(200);
    expect(none.body.patches).toEqual([]);
    expect(none.body.notice).toContain("No usable change");

    mockedGenerate.mockResolvedValueOnce(
      result({ patches: [{ target: "node-booking", value: "Customers choose a time slot", quote: "Customers must choose a time slot.", status: "stated" }] }),
    );
    const slotReply = "Customers must choose a time slot.";
    const rejected = await request(app)
      .post("/api/reply")
      .send({ request: sampleRequest, reply: slotReply, nodes, messages: [{ role: "rejected", text: slotReply }] })
      .expect(200);
    expect(rejected.body.patches[0].rejectedPrior).toBe(true);
    expect(rejected.body.patches[0].warnings.length).toBeGreaterThan(0);
  });

  it("marks a change to an approved target for explicit re-approval", async () => {
    const approvedNodes = nodes.map((node) => (node.id === "node-content" ? { ...node, status: "approved" } : node));
    mockedGenerate.mockResolvedValue(
      result({ patches: [{ target: "node-content", value: "Client supplies menu and photos", quote: "We will also add a gallery.", status: "stated" }] }),
    );
    const response = await request(app).post("/api/reply").send({ request: sampleRequest, reply, nodes: approvedNodes, messages: [] }).expect(200);
    const patch = response.body.patches[0];
    expect(patch.before.status).toBe("approved");
    expect(patch.warnings.some((line: string) => line.includes("re-approve"))).toBe(true);
  });

  it("returns 503 when the reply reader is unavailable", async () => {
    mockedGenerate.mockRejectedValue(fail());
    const response = await request(app).post("/api/reply").send({ request: sampleRequest, reply, nodes, messages: [] }).expect(503);
    expect(response.body.error.code).toBe("AI_UNAVAILABLE");
  });
});
