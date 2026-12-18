import type { AnalysisResponse, ScopeFact } from "../types";
import { edgeId, nodeId } from "./ids";
import type { Evidence, NodeOrigin, NodeStatus, ScopeNode, ScopeEdge } from "./model";
import { locateQuote, verifiedEvidence } from "./quote";

const variantBWords = [
  "live",
  "slot",
  "calendar",
  "availability",
  "self-service",
  "self service",
  "customer account",
  "accounts",
  "multi-page",
  "multi page",
  "delivery",
  "reminder",
  "custom",
  "formal handover",
  "client edits",
  "mock-up",
  "moodboard",
];

export function chooseVariantTag(value: string): "a" | "b" {
  const normalized = value.toLowerCase();
  return variantBWords.some((word) => normalized.includes(word)) ? "b" : "a";
}

function factStatus(fact: ScopeFact): NodeStatus {
  if (fact.status === "Excluded") return "excluded";
  if (fact.status === "Deferred") return "deferred";
  if (fact.status === "Confirmed") return "stated";
  return "open";
}

function factOrigin(fact: ScopeFact, evidence: Evidence | null): NodeOrigin {
  if (fact.status === "Missing" || !evidence) return "template";
  return evidence.status === "verified" ? "client" : "inferred";
}

function factEvidence(fact: ScopeFact, request: string, requestMessageId: string): Evidence | null {
  if (!fact.quote.trim()) return null;
  const located = locateQuote(request, fact.quote);
  if (located) return verifiedEvidence(requestMessageId, request, located.text);
  if (fact.status === "Missing") return null;
  return {
    messageId: requestMessageId,
    quote: fact.quote.slice(0, 1200),
    start: Math.max(0, fact.start),
    end: Math.max(0, fact.end),
    status: "unverified",
  };
}

export function buildFactNode(
  fact: ScopeFact,
  request: string,
  requestMessageId: string,
  at: string,
): ScopeNode {
  const evidence = factEvidence(fact, request, requestMessageId);
  const status = factStatus(fact);
  const title = fact.key.endsWith("Alternative") ? `${fact.title} (alternative)` : fact.title;
  return {
    id: nodeId("decision", fact.key),
    type: "decision",
    title,
    detail: (fact.value || "Not decided").slice(0, 800),
    status,
    origin: factOrigin(fact, evidence),
    evidence,
    scenarioTag: null,
    decisionKey: fact.key,
    createdAt: at,
    history: [
      {
        at,
        action: "created",
        note: "Extracted as an atomic scope fact.",
        fromStatus: null,
        toStatus: status,
      },
    ],
    ...(fact.normalised ? { normalised: fact.normalised.slice(0, 80) } : {}),
    ...(fact.support ? { support: fact.support } : {}),
    ...(fact.supportSource ? { supportSource: fact.supportSource } : {}),
    ...(fact.refinement ? { refinement: true } : {}),
  };
}

const groupKeys: Record<string, string[]> = {
  booking: ["booking", "bookingMethod", "classSchedule"],
  ordering: ["ordering", "delivery", "shop"],
  payment: ["onlinePayment", "paymentMethod", "onlineDeposit"],
  content: ["content", "writtenContent", "classDescriptions", "classOfferings"],
  updates: ["updates", "admin", "maintenance", "adminPlatform"],
  style: ["style", "designDetails"],
  hosting: ["hosting", "domain", "domainPurchase"],
  launch: ["launch", "launchAlternative"],
  pages: ["pages"],
  privacy: ["privacy"],
  placeholders: ["placeholders"],
  contact: ["contact"],
  notifications: ["notifications"],
  cancellation: ["cancellation"],
  accounts: ["accounts"],
  seo: ["seo"],
  finishLine: ["finishLine"],
  reviewDate: ["reviewDate"],
  promotionDate: ["promotionDate"],
};

function relatedDecisionIds(nodes: ScopeNode[], decisionKey: string): string[] {
  const direct = nodes.filter((node) => node.type === "decision" && node.decisionKey === decisionKey);
  if (direct.length > 0) return direct.map((node) => node.id);
  const keys = new Set(groupKeys[decisionKey] ?? [decisionKey]);
  return nodes
    .filter((node) => node.type === "decision" && node.decisionKey && keys.has(node.decisionKey))
    .map((node) => node.id);
}

export function addQuestions(
  nodes: ScopeNode[],
  edges: ScopeEdge[],
  result: Pick<AnalysisResponse, "vagueTerms">,
  request: string,
  requestMessageId: string,
  at: string,
): void {
  for (const term of result.vagueTerms) {
    const located = locateQuote(request, term.phrase);
    if (!located) continue;
    const id = nodeId("question", `${term.decisionKey ?? "general"}:${term.phrase}`);
    if (nodes.some((node) => node.id === id)) continue;
    nodes.push({
      id,
      type: "question",
      title: term.phrase,
      detail: term.explanation,
      status: "open",
      origin: "client",
      evidence: verifiedEvidence(requestMessageId, request, located.text),
      scenarioTag: null,
      decisionKey: term.decisionKey ?? null,
      createdAt: at,
      history: [
        { at, action: "created", note: "Vague wording found in the request.", fromStatus: null, toStatus: "open" },
      ],
    });
    if (!term.decisionKey) continue;
    for (const decisionNodeId of relatedDecisionIds(nodes, term.decisionKey)) {
      edges.push({
        id: edgeId("blocks", id, decisionNodeId),
        type: "blocks",
        from: id,
        to: decisionNodeId,
        note: "Ambiguous wording",
        createdAt: at,
      });
    }
  }
}
