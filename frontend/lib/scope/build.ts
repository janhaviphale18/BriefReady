import type { AnalysisResponse, Requirement, VagueTerm } from "../types";
import { admissionId, edgeId, hash64, messageId, nodeId } from "./ids";
import type { Evidence, NodeOrigin, NodeStatus, Project, ScopeNode } from "./model";
import { locateQuote, verifiedEvidence } from "./quote";
import { projectNameFromRequest } from "./project";
import { skeletonGraph, type DecisionInput } from "./templateGraph";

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

function statusFor(requirement: Requirement, evidence: Evidence | null): NodeStatus {
  if (requirement.status === "Excluded") return "excluded";
  if (requirement.status === "Confirmed" && evidence?.status === "verified") return "stated";
  return "open";
}

function originFor(requirement: Requirement, evidence: Evidence | null): NodeOrigin {
  if (evidence?.status === "verified") return "client";
  return requirement.status === "Missing" ? "template" : "inferred";
}

function decisionInput(requirement: Requirement, evidence: Evidence | null): DecisionInput {
  return {
    key: requirement.decisionKey,
    status: statusFor(requirement, evidence),
    value: requirement.value,
    evidence,
    origin: originFor(requirement, evidence),
    tag: chooseVariantTag(requirement.value),
  };
}

function questionNode(term: VagueTerm, request: string, requestMessageId: string, at: string): ScopeNode | null {
  const located = locateQuote(request, term.phrase);
  if (!located) return null;
  return {
    id: nodeId("question", `${term.decisionKey ?? "general"}:${term.phrase}`),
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
  };
}

export function buildProjectFromAnalysis(
  request: string,
  result: AnalysisResponse,
  actor: string,
  at = new Date().toISOString(),
): Project {
  const requestMessageId = messageId("request", request);
  const messages = [
    {
      id: requestMessageId,
      kind: "request" as const,
      text: request,
      receivedAt: result.analysedAt || at,
      sampleKey: result.sample ? "sample" : null,
    },
  ];

  const inputs: DecisionInput[] = result.requirements.map((requirement) => {
    const located = locateQuote(request, requirement.quote);
    const evidence = located ? verifiedEvidence(requestMessageId, request, located.text) : null;
    return decisionInput(requirement, evidence);
  });

  const graph = skeletonGraph(inputs, at, messages);
  const nodes = [...graph.nodes];
  const edges = [...graph.edges];

  for (const term of result.vagueTerms) {
    const question = questionNode(term, request, requestMessageId, at);
    if (!question) continue;
    if (nodes.some((node) => node.id === question.id)) continue;
    nodes.push(question);
    if (question.decisionKey) {
      const decisionNodeId = nodeId("decision", question.decisionKey);
      if (nodes.some((node) => node.id === decisionNodeId)) {
        edges.push({
          id: edgeId("blocks", question.id, decisionNodeId),
          type: "blocks",
          from: question.id,
          to: decisionNodeId,
          note: "Ambiguous wording",
          createdAt: at,
        });
      }
    }
  }

  const templateNodes = nodes.filter((node) => node.origin === "template").length;
  const admission = {
    id: admissionId("analysis", at, `${result.engine}:${request.length}`),
    kind: "analysis" as const,
    at,
    title: result.sample ? "Sample request analysed" : "Request analysed",
    detail: `${result.engine} extraction. ${result.requirements.length} decisions, ${templateNodes} template-derived items.`,
    quote: null,
    actor,
  };

  return {
    schemaVersion: 1,
    id: `project_${hash64(request)}`,
    name: projectNameFromRequest(request),
    createdAt: at,
    updatedAt: at,
    sampleKey: result.sample ? "sample" : null,
    engine: result.engine,
    messages,
    nodes,
    edges,
    baselines: [],
    proposals: [],
    scenarios: [],
    admissions: [admission],
  };
}

export function evidenceCounts(project: Project): { verified: number; unverified: number } {
  let verified = 0;
  let unverified = 0;
  for (const node of project.nodes) {
    if (!node.evidence) continue;
    if (node.evidence.status === "verified") verified += 1;
    else unverified += 1;
  }
  return { verified, unverified };
}
