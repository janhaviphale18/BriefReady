import type { AnalysisResponse, Claim, ReplyPatch } from "@/lib/types";

export const scopeAt = "2026-12-15T10:00:00.000Z";

export const demoRequest =
  "I want a modern website for my restaurant. Customers should be able to book tables soon. We will provide the menu. We don't need online payment.";

export const demoReply =
  "Customers must choose a time slot. Launch by 20 January. We don't need a blog.";

export function claim(overrides: Partial<Claim> & Pick<Claim, "id" | "category" | "title">): Claim {
  const base: Claim = {
    id: overrides.id,
    category: overrides.category,
    title: overrides.title,
    quote: "",
    start: 0,
    end: 0,
    status: "stated",
    scope: "first_version",
    value: overrides.title,
    reason: "Test fixture.",
    source: "request",
  };
  return { ...base, ...overrides };
}

export function demoClaims(): Claim[] {
  return [
    claim({
      id: "content",
      category: "content",
      title: "Content supplied by client",
      quote: "We will provide the menu.",
      value: "Client supplies the menu",
      status: "stated",
      reason: "Client says they will provide the menu.",
    }),
    claim({
      id: "booking",
      category: "booking",
      title: "Booking flow",
      quote: "Customers should be able to book tables soon.",
      value: "Booking approach not decided",
      status: "open",
      scope: "unspecified",
      reason: "The timing word is vague.",
    }),
    claim({
      id: "launch",
      category: "launch",
      title: "Launch timing",
      quote: "Customers should be able to book tables soon.",
      value: "Not decided",
      status: "open",
      scope: "unspecified",
      reason: "Soon is not a date.",
    }),
    claim({
      id: "style",
      category: "style",
      title: "Visual style",
      quote: "I want a modern website for my restaurant.",
      value: "Modern",
      status: "open",
      scope: "unspecified",
      reason: "Modern needs interpretation.",
    }),
    claim({
      id: "payment",
      category: "payment",
      title: "Online payment",
      quote: "We don't need online payment.",
      value: "No online payment",
      status: "excluded",
      scope: "later",
      reason: "Client ruled it out.",
    }),
  ];
}

export function analysis(overrides: Partial<AnalysisResponse> = {}): AnalysisResponse {
  return {
    engine: "rules",
    provider: "rules",
    attempts: 0,
    saved: false,
    sample: false,
    claims: demoClaims(),
    warnings: [],
    notice: "",
    analysedAt: scopeAt,
    ...overrides,
  };
}

export function replyPatch(overrides: Partial<ReplyPatch> = {}): ReplyPatch {
  const base: ReplyPatch = {
    id: "patch-1",
    targetNodeId: null,
    kind: "modification",
    category: "booking",
    title: "Booking flow",
    before: null,
    after: { status: "stated", value: "Customers choose a time slot", title: "Booking flow", scope: "first_version" },
    quote: "Customers must choose a time slot.",
    start: 0,
    end: 34,
    reason: "The client states the outcome.",
    warnings: [],
    conflict: false,
    refinement: false,
    previousQuote: "",
    rejectedPrior: false,
    source: "rules",
    createdAt: scopeAt,
  };
  return { ...base, ...overrides };
}
