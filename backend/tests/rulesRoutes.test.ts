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

const sampleRequest =
  "I want a modern website for my restaurant. Customers should be able to book tables soon. We will provide the menu.";

describe("health route", () => {
  it("reports rules mode, provider flags and capabilities", async () => {
    const response = await request(app).get("/api/health").expect(200);
    expect(response.body.ok).toBe(true);
    expect(response.body.mode).toBe("rules");
    expect(response.body.extraction).toBe("rules");
    expect(response.body.aiConfigured).toBe(false);
    expect(response.body.capabilities).toEqual({
      analysis: true,
      reply: true,
      scopeGraph: true,
      simulation: true,
      drift: true,
    });
    expect(response.body.savedSamples).toBe(4);
    expect(response.body.providers.gemini.configured).toBe(false);
    expect(response.body.providers.groq.configured).toBe(false);
    expect(response.body.attemptOrder).toEqual([]);
    expect(typeof response.body.now).toBe("string");
  });
});

describe("analyze route in rules mode", () => {
  it("returns guarded open claims that quote the request exactly", async () => {
    const response = await request(app).post("/api/analyze").send({ request: sampleRequest }).expect(200);
    const body = response.body;
    expect(body.engine).toBe("rules");
    expect(body.provider).toBe("rules");
    expect(body.attempts).toBe(0);
    expect(body.saved).toBe(false);
    expect(body.sample).toBe(true);
    expect(Array.isArray(body.claims)).toBe(true);
    expect(body.claims.length).toBeGreaterThan(0);
    for (const claim of body.claims) {
      expect(typeof claim.id).toBe("string");
      expect(typeof claim.category).toBe("string");
      expect(claim.category).not.toMatch(/[A-Z]/);
      expect(typeof claim.title).toBe("string");
      expect(claim.title).not.toMatch(/[a-z][A-Z]/);
      expect(sampleRequest.slice(claim.start, claim.end)).toBe(claim.quote);
      expect(["stated", "open", "excluded", "deferred"]).toContain(claim.status);
      expect(["first_version", "later", "unspecified"]).toContain(claim.scope);
      expect(claim.source).toBe("request");
    }
    const booking = body.claims.find((claim: { category: string }) => claim.category === "booking");
    expect(booking?.status).toBe("open");
    expect(body.notice).toMatch(/Sample|rules/i);
  });

  it("keeps vague wording open and rejects too-short input", async () => {
    const vague = await request(app)
      .post("/api/analyze")
      .send({ request: "We might want a gallery soon, perhaps later, not sure yet." })
      .expect(200);
    expect(vague.body.sample).toBe(false);
    expect(vague.body.claims.length).toBeGreaterThan(0);
    expect(vague.body.claims.some((claim: { status: string }) => claim.status === "open")).toBe(true);
    expect(vague.body.notice).toMatch(/rules/i);

    const short = await request(app).post("/api/analyze").send({ request: "too short" }).expect(400);
    expect(short.body.error.code).toBe("VALIDATION_ERROR");
    expect(short.body.error.keepText).toBe(true);
    expect(Array.isArray(short.body.error.issues)).toBe(true);
  });

  it("does not duplicate claims for repeated sentences", async () => {
    const repeated = `${sampleRequest} We will provide the menu.`;
    const response = await request(app).post("/api/analyze").send({ request: repeated }).expect(200);
    const ids = response.body.claims.map((claim: { id: string }) => claim.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("verify route in rules mode", () => {
  it("does not pretend to check support when no AI verifier is configured", async () => {
    const response = await request(app)
      .post("/api/verify")
      .send({
        request: sampleRequest,
        claims: [
          {
            id: "content",
            title: "Content",
            value: "Client supplies the menu",
            category: "content",
            quote: "We will provide the menu.",
          },
        ],
      })
      .expect(200);
    expect(response.body.checked).toBe(false);
    expect(response.body.results).toEqual([
      {
        id: "content",
        support: "no",
        uncovered: "Not checked.",
        reason: "Not checked: rules mode has no AI verifier.",
      },
    ]);
    expect(response.body.notice).toMatch(/Not checked/i);
  });

  it("rejects a verify payload without claims", async () => {
    const response = await request(app)
      .post("/api/verify")
      .send({ request: sampleRequest, claims: [] })
      .expect(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
    expect(response.body.error.keepText).toBe(true);
  });
});

describe("reply route in rules mode", () => {
  const nodes = [
    {
      id: "node-booking",
      type: "decision",
      title: "Booking flow",
      detail: "Booking approach not decided",
      status: "open",
      category: "booking",
      quote: "Customers should be able to book tables soon.",
    },
    { id: "node-payment", type: "decision", title: "Online payment", detail: "Not decided", status: "open", category: "payment", quote: "" },
  ];

  it("builds patches with the real before state and located quote", async () => {
    const reply = "Customers must choose a time slot.";
    const response = await request(app)
      .post("/api/reply")
      .send({ request: sampleRequest, reply, nodes, messages: [{ role: "request", text: sampleRequest }] })
      .expect(200);
    expect(response.body.engine).toBe("rules");
    expect(response.body.provider).toBe("rules");
    expect(response.body.patches).toHaveLength(1);
    const patch = response.body.patches[0];
    expect(patch.targetNodeId).toBe("node-booking");
    expect(patch.kind).not.toBe("no-change");
    expect(patch.before).toEqual({
      status: "open",
      value: "Booking approach not decided",
      title: "Booking flow",
    });
    expect(patch.quote).toBe(reply);
    expect(patch.start).toBe(0);
    expect(patch.end).toBe(reply.length);
    expect(patch.after.title).toBe("Booking flow");
    expect(patch.category).toBe("booking");
    expect(patch.source).toBe("rules");
  });

  it("creates no patch for thanks or yes and reports no usable change", async () => {
    const response = await request(app)
      .post("/api/reply")
      .send({ request: sampleRequest, reply: "Thanks, yes!", nodes, messages: [] })
      .expect(200);
    expect(response.body.patches).toEqual([]);
    expect(response.body.notice).toMatch(/No usable change/i);
  });

  it("is idempotent for a repeated reply message", async () => {
    const reply = "Customers must choose a time slot.";
    const response = await request(app)
      .post("/api/reply")
      .send({
        request: sampleRequest,
        reply,
        nodes,
        messages: [
          { role: "reply", text: reply },
          { role: "request", text: sampleRequest },
        ],
      })
      .expect(200);
    expect(response.body.patches).toEqual([]);
    expect(response.body.attempts).toBe(0);
    expect(response.body.notice).toMatch(/already read/i);
  });

  it("marks a rejected prior change and warns for an approved target", async () => {
    const reply = "Customers must choose a time slot.";
    const rejectedNode = { ...nodes[0], status: "approved" };
    const response = await request(app)
      .post("/api/reply")
      .send({
        request: sampleRequest,
        reply,
        nodes: [rejectedNode],
        messages: [{ role: "rejected", text: reply }],
      })
      .expect(200);
    const patch = response.body.patches.find((item: { targetNodeId: string }) => item.targetNodeId === "node-booking");
    expect(patch).toBeTruthy();
    expect(patch.rejectedPrior).toBe(true);
    expect(patch.warnings.length).toBeGreaterThan(0);
    expect(patch.before.status).toBe("approved");
  });

  it("rejects invalid reply payloads", async () => {
    const response = await request(app).post("/api/reply").send({ request: sampleRequest, reply: "" }).expect(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
  });
});