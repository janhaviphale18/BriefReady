import type { BlockerGroup, ChecklistItem, DecisionKey, Requirement } from "./types";
import { decisionFor, sortByPriority } from "./decisions";

interface ChecklistDefinition {
  id: string;
  title: string;
  decisionKey: DecisionKey;
  doneWhen: string;
  dependsOn: DecisionKey[];
}

const definitions: ChecklistDefinition[] = [
  {
    id: "booking-form",
    title: "Booking or enquiry form",
    decisionKey: "booking",
    doneWhen: "The form records a preferred date or a live slot and the client receives it.",
    dependsOn: ["booking"],
  },
  {
    id: "booking-confirmation",
    title: "Booking confirmation",
    decisionKey: "booking",
    doneWhen: "The customer sees the confirmed outcome and the client knows it arrived.",
    dependsOn: ["booking"],
  },
  {
    id: "booking-availability",
    title: "Availability handling",
    decisionKey: "booking",
    doneWhen: "The times shown match the client's real availability at launch.",
    dependsOn: ["booking"],
  },
  {
    id: "ordering-form",
    title: "Order form",
    decisionKey: "ordering",
    doneWhen: "Customers can choose items and send an order for the agreed fulfilment.",
    dependsOn: ["ordering"],
  },
  {
    id: "ordering-confirmation",
    title: "Order confirmation",
    decisionKey: "ordering",
    doneWhen: "The customer and the client both know the order was received.",
    dependsOn: ["ordering"],
  },
  {
    id: "payment-step",
    title: "Payment step",
    decisionKey: "payment",
    doneWhen: "The agreed payment step is connected and shows the right amount.",
    dependsOn: ["payment"],
  },
  {
    id: "payment-testing",
    title: "Payment testing",
    decisionKey: "payment",
    doneWhen: "A real test payment and a refund both complete successfully.",
    dependsOn: ["payment"],
  },
  {
    id: "sitemap",
    title: "Sitemap",
    decisionKey: "pages",
    doneWhen: "Every page and its purpose is written down and approved.",
    dependsOn: ["pages"],
  },
  {
    id: "page-wireframes",
    title: "Page wireframes",
    decisionKey: "pages",
    doneWhen: "Each agreed page has an approved layout with real content slots.",
    dependsOn: ["pages"],
  },
  {
    id: "page-content-plan",
    title: "Page content plan",
    decisionKey: "pages",
    doneWhen: "Every page has an owner for its copy and assets.",
    dependsOn: ["pages", "content"],
  },
  {
    id: "launch-schedule",
    title: "Launch schedule",
    decisionKey: "launch",
    doneWhen: "A launch date and a content deadline are agreed in writing.",
    dependsOn: ["launch"],
  },
  {
    id: "qa-window",
    title: "Final QA window",
    decisionKey: "launch",
    doneWhen: "Testing time is booked before the agreed launch date.",
    dependsOn: ["launch", "finishLine"],
  },
  {
    id: "acceptance-checklist",
    title: "Acceptance checklist",
    decisionKey: "finishLine",
    doneWhen: "The client has signed off each agreed finish-line check.",
    dependsOn: ["finishLine"],
  },
  {
    id: "handover",
    title: "Handover",
    decisionKey: "finishLine",
    doneWhen: "Logins, hosting and update notes are handed over.",
    dependsOn: ["finishLine", "hosting", "updates"],
  },
  {
    id: "final-invoice",
    title: "Final invoice",
    decisionKey: "finishLine",
    doneWhen: "The finish line is met and the final invoice can be sent.",
    dependsOn: ["finishLine"],
  },
  {
    id: "final-copy",
    title: "Final page copy",
    decisionKey: "content",
    doneWhen: "Approved copy is in place on every page.",
    dependsOn: ["content"],
  },
  {
    id: "final-assets",
    title: "Photography and assets",
    decisionKey: "content",
    doneWhen: "Every image and asset has arrived with permission to use it.",
    dependsOn: ["content"],
  },
  {
    id: "account-screens",
    title: "Sign-in screens",
    decisionKey: "accounts",
    doneWhen: "Create, sign in and reset all work on mobile and desktop.",
    dependsOn: ["accounts"],
  },
  {
    id: "account-data",
    title: "Account data fields",
    decisionKey: "accounts",
    doneWhen: "Every stored field is agreed and has a reason to exist.",
    dependsOn: ["accounts"],
  },
  {
    id: "notification-templates",
    title: "Notification templates",
    decisionKey: "notifications",
    doneWhen: "Each agreed message is written, tested and received.",
    dependsOn: ["notifications"],
  },
  {
    id: "notification-trigger",
    title: "Notification trigger",
    decisionKey: "notifications",
    doneWhen: "The event that sends each message has been tested end to end.",
    dependsOn: ["notifications"],
  },
  {
    id: "cancellation-flow",
    title: "Cancellation flow",
    decisionKey: "cancellation",
    doneWhen: "The agreed cancellation path works and the policy is visible.",
    dependsOn: ["cancellation", "booking"],
  },
  {
    id: "design-mockups",
    title: "Design mock-ups",
    decisionKey: "style",
    doneWhen: "The client has approved a visual direction against a reference.",
    dependsOn: ["style"],
  },
  {
    id: "design-signoff",
    title: "Design sign-off",
    decisionKey: "style",
    doneWhen: "The approved design matches every agreed page.",
    dependsOn: ["style", "pages"],
  },
  {
    id: "domain-connection",
    title: "Domain connection",
    decisionKey: "hosting",
    doneWhen: "The agreed domain resolves to the live site with HTTPS.",
    dependsOn: ["hosting"],
  },
  {
    id: "hosting-setup",
    title: "Hosting setup",
    decisionKey: "hosting",
    doneWhen: "The site runs on the agreed host with access documented.",
    dependsOn: ["hosting"],
  },
  {
    id: "update-process",
    title: "Update process",
    decisionKey: "updates",
    doneWhen: "Who edits what, and how, is written down and tried once.",
    dependsOn: ["updates"],
  },
  {
    id: "handover-notes",
    title: "Handover notes",
    decisionKey: "updates",
    doneWhen: "A short guide covers editing, publishing and who to call.",
    dependsOn: ["updates"],
  },
];

export function buildChecklist(requirements: Requirement[]): ChecklistItem[] {
  const byKey = new Map(requirements.map((requirement) => [requirement.decisionKey, requirement]));
  const open = new Set(
    requirements
      .filter((requirement) => requirement.status === "Unclear" || requirement.status === "Missing")
      .map((requirement) => requirement.decisionKey),
  );
  const excluded = new Set(
    requirements
      .filter((requirement) => requirement.status === "Excluded")
      .map((requirement) => requirement.decisionKey),
  );

  return definitions.flatMap((definition) => {
    const primary = byKey.get(definition.decisionKey);
    if (!primary || primary.status === "Excluded") return [];
    const relevantDependencies = definition.dependsOn.filter(
      (key) => byKey.has(key) && !excluded.has(key),
    );
    const blockedBy = relevantDependencies.filter((key) => open.has(key));
    return [
      {
        id: definition.id,
        title: definition.title,
        decisionKey: definition.decisionKey,
        doneWhen: blockedBy.length === 0 ? definition.doneWhen : null,
        blockedBy,
        status: blockedBy.length === 0 ? ("Ready" as const) : ("To be confirmed" as const),
      },
    ];
  });
}

export function buildBlockers(requirements: Requirement[]): BlockerGroup[] {
  const checklist = buildChecklist(requirements);
  const open = requirements
    .filter((requirement) => requirement.status === "Unclear" || requirement.status === "Missing")
    .sort((left, right) => decisionFor(left.decisionKey).priority - decisionFor(right.decisionKey).priority);

  return open.flatMap((requirement) => {
    const items = checklist.filter((item) => item.blockedBy.includes(requirement.decisionKey));
    if (items.length === 0) return [];
    return [
      {
        decisionKey: requirement.decisionKey,
        title: requirement.title,
        status: requirement.status,
        items,
      },
    ];
  });
}

export function blockerSummary(groups: BlockerGroup[]): string {
  const itemCount = new Set(groups.flatMap((group) => group.items.map((item) => item.id))).size;
  if (groups.length === 0) return "No checklist items are blocked.";
  return `${groups.length} open ${groups.length === 1 ? "decision holds" : "decisions hold"} up ${itemCount} checklist ${
    itemCount === 1 ? "item" : "items"
  }.`;
}

export function orderedDependencyKeys(requirements: Requirement[]): DecisionKey[] {
  return sortByPriority(
    requirements
      .filter((requirement) => requirement.status === "Unclear" || requirement.status === "Missing")
      .map((requirement) => requirement.decisionKey),
  );
}
