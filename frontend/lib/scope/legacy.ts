import { admissionId, edgeId, hash64, messageId, nodeId } from "./ids";
import type {
  LegacyLedgerEntry,
  LegacyReplyRound,
  LegacyRequirement,
  LegacySavedBrief,
  LegacyStatus,
  LegacyWorkspaceFile,
} from "./legacySchema";
import type { Admission, NodeStatus, Project, ScopeEdge, ScopeGraph, ScopeNode } from "./model";
import { locateQuote, unverifiedEvidence } from "./quote";
import { decisionTemplateByKey } from "./templates";

function linkLegacyDependencies(nodes: ScopeNode[], at: string): ScopeEdge[] {
  const present = new Set(nodes.map((node) => node.decisionKey).filter((key): key is string => key !== null));
  const added: ScopeEdge[] = [];
  for (const key of present) {
    const template = decisionTemplateByKey.get(key);
    if (!template) continue;
    for (const dependency of template.dependsOn) {
      if (!present.has(dependency)) continue;
      added.push({
        id: edgeId("depends_on", nodeId("decision", key), nodeId("decision", dependency)),
        type: "depends_on",
        from: nodeId("decision", key),
        to: nodeId("decision", dependency),
        note: "",
        createdAt: at,
      });
    }
  }
  return added;
}

export type { LegacyLibraryFile, LegacySavedBrief, LegacyWorkspaceFile } from "./legacySchema";
export { parseLegacyLibrary, parseLegacyWorkspace } from "./legacySchema";

const statusMap: Record<LegacyStatus, NodeStatus> = {
  Confirmed: "approved",
  Unclear: "open",
  Missing: "open",
  Excluded: "excluded",
};

const admissionKindMap: Record<LegacyLedgerEntry["kind"], Admission["kind"]> = {
  analysis: "analysis",
  reply: "reply",
  proposal: "change",
  verdict: "verdict",
  edit: "edit",
};

function legacyAdmission(at: string, title: string, detail: string, kind: Admission["kind"], quote?: string): Admission {
  return {
    id: admissionId(kind, at, `${title}:${detail}`),
    kind,
    at,
    title: title.slice(0, 160),
    detail: detail.slice(0, 600),
    quote: quote ? quote.slice(0, 1200) : null,
    actor: "This browser",
  };
}

function ledgerAdmissions(entries: LegacyLedgerEntry[]): Admission[] {
  return entries.map((entry) =>
    legacyAdmission(entry.at, entry.title, entry.detail, admissionKindMap[entry.kind], entry.quote),
  );
}

function requirementNode(
  requirement: LegacyRequirement,
  request: string,
  createdAt: string,
  updatedAt: string,
  actor: string,
  messageIdValue: string,
): ScopeNode {
  const status = statusMap[requirement.status];
  const quote = requirement.quote.trim();
  const located = quote ? locateQuote(request, quote) : null;
  const evidence = quote ? unverifiedEvidence(messageIdValue, located?.text ?? quote) : null;
  const history: ScopeNode["history"] = [
    {
      at: createdAt,
      action: "created",
      note: "Migrated from an earlier brief.",
      fromStatus: null,
      toStatus: status,
    },
  ];
  if (requirement.status === "Confirmed") {
    history.push({
      at: updatedAt,
      action: "approved",
      note: `Carried over from an earlier confirmed decision. Recorded for ${actor}.`,
      fromStatus: "open",
      toStatus: "approved",
    });
  }
  return {
    id: nodeId("decision", requirement.decisionKey),
    type: "decision",
    title: requirement.title || requirement.decisionKey,
    detail: requirement.value.slice(0, 800),
    status,
    origin: quote ? "client" : "freelancer",
    evidence: evidence ? { ...evidence, start: located?.start ?? 0, end: located?.end ?? 0 } : null,
    scenarioTag: null,
    decisionKey: requirement.decisionKey,
    createdAt,
    history,
  };
}

function snapshotGraph(
  brief: LegacySavedBrief,
  actor: string,
): { graph: ScopeGraph; admissions: Admission[] } {
  const request = brief.data.request;
  const requestMessageId = messageId("request", request);
  const messages: ScopeGraph["messages"] = [
    { id: requestMessageId, kind: "request", text: request, receivedAt: brief.createdAt, sampleKey: null },
  ];
  const nodes = brief.data.requirements.map((requirement) =>
    requirementNode(requirement, request, brief.createdAt, brief.updatedAt, actor, requestMessageId),
  );
  const edges: ScopeEdge[] = [];
  for (const edge of linkLegacyDependencies(nodes, brief.createdAt)) edges.push(edge);

  (brief.data.replyRounds ?? []).forEach((round: LegacyReplyRound, index) => {
    messages.push({
      id: messageId("reply", round.text, index),
      kind: "reply",
      text: round.text,
      receivedAt: round.at,
      sampleKey: null,
    });
    nodes.push({
      id: nodeId("statement", `${brief.id}:reply:${index}`),
      type: "statement",
      title: `Client reply ${index + 1}`,
      detail: round.text.slice(0, 800),
      status: "stated",
      origin: "client",
      evidence: null,
      scenarioTag: null,
      decisionKey: null,
      createdAt: round.at,
      history: [
        { at: round.at, action: "created", note: "Migrated reply.", fromStatus: null, toStatus: "stated" },
      ],
    });
  });

  const admissions = [
    ...ledgerAdmissions(brief.data.ledger ?? []),
    ...(brief.data.replyRounds ?? []).map((round: LegacyReplyRound) =>
      legacyAdmission(round.at, "Migrated client reply", round.notice || round.text.slice(0, 300), "reply"),
    ),
  ];

  return { graph: { messages, nodes, edges }, admissions };
}

export function migratedProjectId(briefId: string): string {
  return `project_${hash64(`legacy\u0000${briefId}`)}`;
}

export function convertLegacyBrief(brief: LegacySavedBrief, actor = "This browser"): Project {
  const { graph, admissions } = snapshotGraph(brief, actor);
  const engine = brief.data.analysisEngine ?? null;
  return {
    schemaVersion: 1,
    id: migratedProjectId(brief.id),
    name: brief.name.slice(0, 120),
    createdAt: brief.createdAt,
    updatedAt: brief.updatedAt,
    sampleKey: null,
    engine,
    messages: graph.messages,
    nodes: graph.nodes,
    edges: graph.edges,
    baselines: [],
    proposals: [],
    scenarios: [],
    admissions,
    openItems: [],
  };
}

export function convertLegacyWorkspace(file: LegacyWorkspaceFile, actor = "This browser"): Project | null {
  if (file.state.requirements.length === 0) return null;
  const at = new Date().toISOString();
  const brief: LegacySavedBrief = {
    id: `workspace-${hash64(file.state.request)}`,
    name: file.state.currentBriefName?.trim() || "Recovered workspace",
    createdAt: at,
    updatedAt: at,
    data: {
      request: file.state.request,
      requirements: file.state.requirements,
      ledger: file.state.ledger,
      replyRounds: file.state.replyRounds,
      analysisEngine: file.state.analysisEngine ?? null,
    },
  };
  return { ...convertLegacyBrief(brief, actor), name: brief.name };
}
