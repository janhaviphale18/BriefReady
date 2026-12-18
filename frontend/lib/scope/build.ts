import type { AnalysisResponse, Requirement } from "../types";
import { admissionId, hash64, messageId } from "./ids";
import { addQuestions, buildFactNode, chooseVariantTag } from "./factGraph";
import type { Evidence, NodeOrigin, NodeStatus, Project, ScopeNode } from "./model";
import { locateQuote, verifiedEvidence } from "./quote";
import { projectNameFromRequest } from "./project";
import { skeletonGraph, type DecisionInput } from "./templateGraph";

export { chooseVariantTag } from "./factGraph";

function statusFor(requirement: Requirement, evidence: Evidence | null): NodeStatus {
  if (requirement.status === "Excluded") return "excluded";
  if (requirement.status === "Deferred") return "deferred";
  if (requirement.status === "Confirmed" && evidence?.status === "verified") return "stated";
  return "open";
}

function originFor(requirement: Requirement, evidence: Evidence | null): NodeOrigin {
  if (requirement.status === "Missing" || !evidence) return "template";
  return evidence.status === "verified" ? "client" : "inferred";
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

  const facts = result.facts ?? [];
  const atomic = facts.length > 0;
  let nodes: ScopeNode[] = [];
  let edges: Project["edges"] = [];

  if (atomic) {
    for (const fact of facts) {
      const node = buildFactNode(fact, request, requestMessageId, at);
      if (nodes.some((candidate) => candidate.id === node.id)) continue;
      nodes.push(node);
    }
  } else {
    const inputs: DecisionInput[] = result.requirements.map((requirement) => {
      const located = locateQuote(request, requirement.quote);
      const evidence = located ? verifiedEvidence(requestMessageId, request, located.text) : null;
      return decisionInput(requirement, evidence);
    });
    const graph = skeletonGraph(inputs, at, messages);
    nodes = [...graph.nodes];
    edges = [...graph.edges];
  }

  addQuestions(nodes, edges, result, request, requestMessageId, at);

  const templateNodes = nodes.filter((node) => node.origin === "template").length;
  const admission = {
    id: admissionId("analysis", at, `${result.engine}:${request.length}`),
    kind: "analysis" as const,
    at,
    title: result.sample ? "Sample request analysed" : "Request analysed",
    detail: atomic
      ? `${result.engine} extraction. ${facts.length} atomic facts, ${templateNodes} still unspecified.`
      : `${result.engine} extraction. ${result.requirements.length} decisions, ${templateNodes} template-derived items.`,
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
    openItems: [],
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
