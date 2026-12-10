import { decisionFor } from "@/lib/decisions";
import type { DecisionKey, Proposal, Requirement, Status } from "@/lib/types";

export function requirement(
  decisionKey: DecisionKey,
  status: Status,
  value: string,
  quote = "",
): Requirement {
  return {
    id: decisionKey,
    decisionKey,
    title: decisionFor(decisionKey).title,
    value,
    status,
    quote,
    source: "request",
    reason: "Test fixture.",
  };
}

export function proposal(decisionKey: DecisionKey, overrides: Partial<Proposal> = {}): Proposal {
  const base: Proposal = {
    id: `proposal-${decisionKey}`,
    decisionKey,
    title: decisionFor(decisionKey).title,
    before: { status: "Unclear", value: "Not decided" },
    after: { status: "Confirmed", value: "Live slots" },
    quote: "Customers must choose a time slot.",
    reason: "The client states the outcome.",
    warnings: [],
    conflict: false,
    followUp: null,
    rejectedPrior: false,
    source: "rules",
    createdAt: "2026-12-10T10:00:00.000Z",
    verdict: "pending",
  };
  return { ...base, ...overrides };
}

export const demoRequest =
  "I want a modern website for my restaurant. Customers should be able to book tables soon. We will provide the menu.";

export const demoReply =
  "Customers must choose a time slot. We don't need online payment. Launch by 20 January. The design might be simple.";

export function demoRequirements(): Requirement[] {
  return [
    requirement("booking", "Unclear", "Enquiry or live slots", "Customers should be able to book tables soon."),
    requirement("style", "Unclear", "Quiet or bold", "I want a modern website for my restaurant."),
    requirement("launch", "Unclear", "The exact date", "Customers should be able to book tables soon."),
    requirement("content", "Confirmed", "Client supplies the menu", "We will provide the menu."),
    requirement("payment", "Missing", "Not decided"),
    requirement("pages", "Missing", "Not decided"),
    requirement("finishLine", "Missing", "Not decided"),
  ];
}
