import { z } from "zod";
import { admissionId, hash64, messageId, nodeId } from "./ids";
import type { Admission, NodeStatus, Project, ScopeEdge, ScopeGraph, ScopeNode } from "./model";
import { locateQuote, unverifiedEvidence } from "./quote";
import { linkDependencies } from "./templateGraph";

const legacyStatusSchema = z.enum(["Confirmed", "Unclear", "Missing", "Excluded"]);

const legacyRequirementSchema = z.object({
  id: z.string(),
  decisionKey: z.string(),
  title: z.string(),
  value: z.string(),
  status: legacyStatusSchema,
  quote: z.string(),
  source: z.string(),
  reason: z.string(),
});

const legacyLedgerSchema = z.object({
  id: z.string(),
  kind: z.enum(["analysis", "reply", "proposal", "verdict", "edit"]),
  at: z.string(),
  title: z.string(),
  detail: z.string(),
  quote: z.string().optional(),
  verdict: z.string().optional(),
});

const legacyReplyRoundSchema = z.object({
  id: z.string(),
  text: z.string(),
  at: z.string(),
  engine: z.string(),
  notice: z.string(),
});

const legacyBriefSnapshotSchema = z.object({
  request: z.string(),
  requirements: z.array(legacyRequirementSchema),
  vagueTerms: z.array(z.object({ id: z.string(), phrase: z.string(), explanation: z.string() })).optional(),
  forks: z.array(z.unknown()).optional(),
  questions: z.array(z.unknown()).optional(),
  replyRounds: z.array(legacyReplyRoundSchema).optional(),
  proposals: z.array(z.unknown()).optional(),
  ledger: z.array(legacyLedgerSchema).optional(),
  briefDraft: z.string().optional(),
  briefEdited: z.boolean().optional(),
  analysisEngine: z.enum(["gemini", "groq", "rules"]).nullable().optional(),
  analysisNotice: z.string().optional(),
  analysisSaved: z.boolean().optional(),
  step: z.number().optional(),
});

export const legacySavedBriefSchema = z.object({
  id: z.string(),
  name: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
  data: legacyBriefSnapshotSchema,
});

export const legacyLibraryFileSchema = z.object({
  state: z.object({ briefs: z.array(legacySavedBriefSchema) }),
  version: z.number(),
});

export const legacyWorkspaceFileSchema = z.object({
  state: z.object({
    request: z.string(),
    requirements: z.array(legacyRequirementSchema),
    ledger: z.array(legacyLedgerSchema).optional(),
    replyRounds: z.array(legacyReplyRoundSchema).optional(),
    analysisEngine: z.enum(["gemini", "groq", "rules"]).nullable().optional(),
    currentBriefName: z.string().optional(),
  }),
  version: z.number(),
});

export type LegacySavedBrief = z.infer<typeof legacySavedBriefSchema>;
export type LegacyLibraryFile = z.infer<typeof legacyLibraryFileSchema>;
export type LegacyWorkspaceFile = z.infer<typeof legacyWorkspaceFileSchema>;
type LegacyRequirement = z.infer<typeof legacyRequirementSchema>;
type LegacyLedgerEntry = z.infer<typeof legacyLedgerSchema>;
type LegacyReplyRound = z.infer<typeof legacyReplyRoundSchema>;

const statusMap: Record<z.infer<typeof legacyStatusSchema>, NodeStatus> = {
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
      note: "Migrated from a Round 2 brief.",
      fromStatus: null,
      toStatus: status,
    },
  ];
  if (requirement.status === "Confirmed") {
    history.push({
      at: updatedAt,
      action: "approved",
      note: `Carried over from a Round 2 Confirmed decision. Recorded for ${actor}.`,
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
  for (const edge of linkDependencies(nodes, edges, brief.createdAt)) edges.push(edge);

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

export function parseLegacyLibrary(raw: string): LegacyLibraryFile | null {
  try {
    const parsed = legacyLibraryFileSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export function parseLegacyWorkspace(raw: string): LegacyWorkspaceFile | null {
  try {
    const parsed = legacyWorkspaceFileSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}
