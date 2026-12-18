import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  process.env.NODE_ENV = "test";
  process.env.LLM_MODE = "gemini";
  process.env.GEMINI_API_KEY = "test-gemini-key";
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

const context = {
  decision: { id: "node-booking", key: "booking", title: "Booking flow", question: "How should bookings work?" },
  agreed: [{ id: "node-content", title: "Content supplied by client" }],
  excluded: [{ id: "node-payment", title: "Online payment" }],
  related: [{ id: "node-launch", title: "Launch timing" }],
};

function validPlans() {
  return {
    planA: {
      title: "Booking flow: Enquiry first",
      deliverables: [
        { title: "Enquiry form", linksTo: "Booking flow" },
        { title: "Manual confirmation", linksTo: "Booking flow" },
      ],
      dependencies: ["Launch timing"],
      newDecisions: ["Deposit rule"],
      questions: ["How are enquiries confirmed?"],
      risks: ["Manual handling depends on staff."],
      acceptance: ["Enquiry arrives in the client inbox."],
    },
    planB: {
      title: "Booking flow: Live slots",
      deliverables: [
        { title: "Slot picker", linksTo: "Booking flow" },
        { title: "Manual confirmation", linksTo: "Booking flow" },
      ],
      dependencies: ["Launch timing"],
      newDecisions: ["Deposit rule"],
      questions: ["Which slots can be reserved?"],
      risks: ["Slot capacity depends on the studio."],
      acceptance: ["Customer reserves a time slot."],
    },
  };
}

function result<T>(data: T, attempts = 1) {
  return {
    data,
    engine: "gemini" as const,
    provider: "gemini" as const,
    model: "gemini-test",
    attempts,
    diagnostics: [],
  };
}

beforeEach(() => {
  mockedGenerate.mockReset();
});

describe("simulate route in AI mode", () => {
  it("returns validated AI plans with their real source and model", async () => {
    mockedGenerate.mockResolvedValueOnce(result(validPlans(), 2));
    const response = await request(app).post("/api/simulate").send(context).expect(200);
    expect(response.body.source).toBe("ai");
    expect(response.body.engine).toBe("gemini");
    expect(response.body.provider).toBe("gemini");
    expect(response.body.model).toBe("gemini-test");
    expect(response.body.attempts).toBe(2);
    expect(response.body.plans.planA.title).toBe("Booking flow: Enquiry first");
    expect(response.body.notice).toContain("checked by code");
    expect(mockedGenerate).toHaveBeenCalledTimes(1);
  });

  it("retries once with validation errors before accepting corrected plans", async () => {
    const invalid = validPlans();
    invalid.planB.title = invalid.planA.title;
    mockedGenerate.mockResolvedValueOnce(result(invalid)).mockResolvedValueOnce(result(validPlans()));
    const response = await request(app).post("/api/simulate").send(context).expect(200);
    expect(response.body.source).toBe("ai");
    expect(response.body.attempts).toBe(2);
    expect(mockedGenerate).toHaveBeenCalledTimes(2);
    const second = mockedGenerate.mock.calls[1]?.[0];
    expect(second?.user).toContain("must name two different outcomes");
  });

  it("falls back to labelled template plans when both AI attempts break a rule", async () => {
    const invalid = validPlans();
    invalid.planA.deliverables = [{ title: "Online payment form", linksTo: "Booking flow" }];
    mockedGenerate.mockResolvedValueOnce(result(invalid)).mockResolvedValueOnce(result(invalid));
    const response = await request(app).post("/api/simulate").send(context).expect(200);
    expect(response.body.source).toBe("template");
    expect(response.body.engine).toBe("rules");
    expect(response.body.attempts).toBe(0);
    expect(response.body.notice).toContain("broke a scope rule");
    expect(JSON.stringify(response.body.plans)).not.toContain("Online payment form");
    expect(mockedGenerate).toHaveBeenCalledTimes(2);
  });

  it("falls back to labelled template plans when providers fail", async () => {
    mockedGenerate.mockRejectedValue(new LlmUnavailableError("No AI provider returned usable JSON.", 2));
    const response = await request(app).post("/api/simulate").send(context).expect(200);
    expect(response.body.source).toBe("template");
    expect(response.body.notice).toContain("did not return usable plans");
    expect(response.body.plans.planA.title).toContain("Booking flow");
  });

  it("rejects an invalid request before calling the provider", async () => {
    await request(app).post("/api/simulate").send({ decision: { id: "", title: "" } }).expect(400);
    expect(mockedGenerate).not.toHaveBeenCalled();
  });
});
