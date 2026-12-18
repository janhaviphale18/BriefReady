import type { AnalysisResponse, Claim, SupportVerdict, VerificationResult } from "../types";
import { admissionId, hash64, messageId, nodeId } from "./ids";
import type { Evidence, NodeStatus, Project, ScopeNode } from "./model";
import { locateQuote } from "./quote";
import { projectNameFromRequest } from "./project";
import { scopeCounts } from "./counts";
export { evidenceCounts } from "./counts";

function nodeStatusFor(claim: Claim): NodeStatus {
  if (claim.status === "excluded") return "excluded";
  if (claim.status === "deferred") return "deferred";
  if (claim.status === "stated") return "stated";
  return "open";
}

function evidenceFor(claim: Claim, request: string, requestMessageId: string): Evidence | null {
  const located = locateQuote(request, claim.quote);
  if (!located) return null;
  return {
    messageId: requestMessageId,
    quote: located.text,
    start: located.start,
    end: located.end,
    status: "verified",
  };
}

function humanTitle(claim: Claim): string {
  const raw = claim.title.trim();
  if (raw && !/[a-z][A-Z]/.test(raw) && !/^[a-z0-9]+(?:[-_][a-z0-9]+)+$/.test(raw)) return raw;
  const words = claim.category.replace(/[-_]+/g, " ").trim();
  if (!words) return "Scope item";
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function claimNode(claim: Claim, request: string, requestMessageId: string, at: string): ScopeNode {
  const evidence = evidenceFor(claim, request, requestMessageId);
  const status = nodeStatusFor(claim);
  const category = claim.category.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-") || "other";
  const value = claim.value.trim() || claim.quote.trim() || `Not decided: ${claim.title}`;
  return {
    id: nodeId("decision", claim.id),
    type: "decision",
    title: humanTitle(claim).slice(0, 160),
    detail: value.slice(0, 800),
    status,
    origin: evidence ? "client" : "inferred",
    evidence,
    scenarioTag: null,
    decisionKey: category === "other" ? null : category.slice(0, 60),
    createdAt: at,
    history: [
      {
        at,
        action: "created",
        note: `Extracted from client wording (${claim.scope.replace("_", " ")}).`,
        fromStatus: null,
        toStatus: status,
      },
    ],
    ...(claim.normalised ? { normalised: claim.normalised.slice(0, 80) } : {}),
    support: "unchecked",
    supportSource: "none",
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
  const nodes = result.claims.map((claim) => claimNode(claim, request, requestMessageId, at));
  const admission = {
    id: admissionId("analysis", at, `${result.engine}:${request.length}`),
    kind: "analysis" as const,
    at,
    title: result.sample ? "Sample request analysed" : "Request analysed",
    detail: `${result.engine === "rules" ? "Limited rules extraction" : "AI extraction"}. ${nodes.length} claim${
      nodes.length === 1 ? "" : "s"
    } extracted from client wording. Nothing approved automatically.`,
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
    edges: [],
    baselines: [],
    proposals: [],
    scenarios: [],
    admissions: [admission],
    openItems: [],
  };
}

function supportLevel(verdict: SupportVerdict): NonNullable<ScopeNode["support"]> {
  if (verdict === "yes") return "supported";
  if (verdict === "partly") return "unclear";
  return "contradicted";
}

export function applyVerification(
  project: Project,
  results: VerificationResult[],
  checked: boolean,
  at = new Date().toISOString(),
): Project {
  const byId = new Map(results.map((result) => [result.id, result]));
  const nodes = project.nodes.map((node) => {
    const hit = results.find((result) => nodeId("decision", result.id) === node.id) ?? byId.get(node.id);
    if (!hit || node.evidence?.status !== "verified") return node;
    if (!checked) {
      if (node.support === "unchecked" && node.supportSource === "none") return node;
      return { ...node, support: "unchecked" as const, supportSource: "none" as const };
    }
    const support = supportLevel(hit.support);
    const downgrade = hit.support !== "yes" && node.status === "stated";
    const nextStatus: NodeStatus = downgrade ? "open" : node.status;
    const reason = hit.reason.trim().slice(0, 400);
    const uncovered = hit.uncovered.trim().slice(0, 300);
    return {
      ...node,
      support,
      supportSource: "ai" as const,
      ...(reason ? { supportReason: reason } : {}),
      ...(uncovered ? { supportUncovered: uncovered } : {}),
      status: nextStatus,
      history: [
        ...node.history,
        {
          at,
          action: "status_changed" as const,
          note:
            hit.support === "yes"
              ? "AI verifier: the quote supports the claim."
              : `AI verifier: ${hit.support === "partly" ? "partly supports" : "does not support"} the claim.${
                  uncovered ? ` Uncovered: ${uncovered}` : ""
                }`,
          fromStatus: node.status,
          toStatus: nextStatus,
        },
      ].slice(-60),
    };
  });
  return { ...project, nodes, updatedAt: at };
}

export function replicationSummary(project: Project): string {
  const counts = scopeCounts(project);
  return `${counts.clientBacked} client-backed, ${counts.approved} approved, ${counts.openDecisions} open, ${counts.exclusions} excluded, ${counts.deferrals} deferred, ${counts.suggestions} template suggestions outside scope`;
}
