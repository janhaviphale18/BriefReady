import { z } from "zod";

export const nodeTypes = [
  "statement",
  "requirement",
  "decision",
  "assumption",
  "constraint",
  "exclusion",
  "deliverable",
  "acceptance",
  "question",
] as const;

export const nodeStatuses = [
  "stated",
  "open",
  "proposed",
  "approved",
  "excluded",
  "deferred",
  "conflicted",
] as const;

export const nodeOrigins = ["client", "inferred", "freelancer", "template"] as const;

export const edgeTypes = [
  "supported_by",
  "depends_on",
  "blocks",
  "conflicts_with",
  "produces",
  "requires_test",
  "changes",
  "requires_approval",
] as const;

export const messageKinds = ["request", "reply", "change"] as const;

export const changeTypes = [
  "addition",
  "removal",
  "modification",
  "contradiction",
  "deferral",
] as const;

export const proposalStatuses = [
  "pending",
  "accepted",
  "rejected",
  "clarification_requested",
  "deferred",
  "edited",
] as const;

export const scenarioTags = ["a", "b", "shared"] as const;

export const scenarioStatuses = [
  "draft",
  "chosen_a",
  "chosen_b",
  "rejected",
  "needs_client",
] as const;

export const evidenceStatuses = ["verified", "unverified"] as const;

export const admissionKinds = [
  "analysis",
  "reply",
  "verdict",
  "edit",
  "simulation",
  "baseline",
  "change",
] as const;

export type NodeType = (typeof nodeTypes)[number];
export type NodeStatus = (typeof nodeStatuses)[number];
export type NodeOrigin = (typeof nodeOrigins)[number];
export type EdgeType = (typeof edgeTypes)[number];
export type MessageKind = (typeof messageKinds)[number];
export type ChangeType = (typeof changeTypes)[number];
export type ProposalStatus = (typeof proposalStatuses)[number];
export type ScenarioTag = (typeof scenarioTags)[number];
export type ScenarioStatus = (typeof scenarioStatuses)[number];
export type EvidenceStatus = (typeof evidenceStatuses)[number];
export type AdmissionKind = (typeof admissionKinds)[number];

export const evidenceSchema = z.object({
  messageId: z.string().min(1),
  quote: z.string().min(1).max(1200),
  start: z.number().int().nonnegative(),
  end: z.number().int().nonnegative(),
  status: z.enum(evidenceStatuses),
});

export const nodeHistorySchema = z.object({
  at: z.string().min(1),
  action: z.enum([
    "created",
    "edited",
    "status_changed",
    "evidence_added",
    "approved",
    "excluded",
    "deferred",
    "merged",
  ]),
  note: z.string().max(300),
  fromStatus: z.enum(nodeStatuses).nullable(),
  toStatus: z.enum(nodeStatuses).nullable(),
});

export const nodeSchema = z.object({
  id: z.string().min(1),
  type: z.enum(nodeTypes),
  title: z.string().min(1).max(160),
  detail: z.string().max(800),
  status: z.enum(nodeStatuses),
  origin: z.enum(nodeOrigins),
  evidence: evidenceSchema.nullable(),
  scenarioTag: z.enum(scenarioTags).nullable(),
  decisionKey: z.string().min(1).max(40).nullable(),
  createdAt: z.string().min(1),
  history: z.array(nodeHistorySchema).max(60),
});

export const edgeSchema = z.object({
  id: z.string().min(1),
  type: z.enum(edgeTypes),
  from: z.string().min(1),
  to: z.string().min(1),
  note: z.string().max(240),
  createdAt: z.string().min(1),
});

export const messageSchema = z.object({
  id: z.string().min(1),
  kind: z.enum(messageKinds),
  text: z.string().min(1).max(8000),
  receivedAt: z.string().min(1),
  sampleKey: z.string().min(1).max(40).nullable(),
});

export const graphSnapshotSchema = z.object({
  messages: z.array(messageSchema),
  nodes: z.array(nodeSchema),
  edges: z.array(edgeSchema),
});

export const approvalSchema = z.object({
  approvedBy: z.string().min(1).max(80),
  approvedAt: z.string().min(1),
  note: z.string().max(300),
});

export const baselineSchema = z.object({
  id: z.string().min(1),
  version: z.number().int().positive(),
  projectId: z.string().min(1),
  graph: graphSnapshotSchema,
  createdAt: z.string().min(1),
  approval: approvalSchema,
  changelog: z.array(z.string().max(400)),
  parentVersion: z.number().int().positive().nullable(),
});

export const changeSchema = z.object({
  type: z.enum(changeTypes),
  quote: z.string().min(1).max(1200),
  targetNodeIds: z.array(z.string()),
  before: z.string().max(800),
  after: z.string().max(800),
  proposedType: z.enum(nodeTypes).nullable(),
  proposedTitle: z.string().max(160).nullable(),
  proposedStatus: z.enum(nodeStatuses).nullable(),
});

export const impactSchema = z.object({
  deliverables: z.array(z.string()),
  dependencies: z.array(z.string()),
  openDecisions: z.array(z.string()),
  acceptance: z.array(z.string()),
  questions: z.array(z.string()),
  affectedNodeIds: z.array(z.string()),
});

export const changeProposalSchema = z.object({
  id: z.string().min(1),
  projectId: z.string().min(1),
  sourceMessageId: z.string().min(1),
  summary: z.string().max(300),
  changes: z.array(changeSchema).min(1),
  impact: impactSchema,
  status: z.enum(proposalStatuses),
  createdAt: z.string().min(1),
  decidedAt: z.string().min(1).nullable(),
  decidedBy: z.string().max(80).nullable(),
  decisionNote: z.string().max(300),
});

export const planSchema = z.object({
  value: z.string().min(1).max(200),
  deliverables: z.array(z.string().max(120)),
  requirements: z.array(z.string().max(160)),
  dependencies: z.array(z.string().max(120)),
  technicalDecisions: z.array(z.string().max(160)),
  questions: z.array(z.string().max(200)),
  risks: z.array(z.string().max(200)),
  constraints: z.array(z.string().max(200)),
  acceptance: z.array(z.string().max(200)),
});

export const scenarioDiffSchema = z.object({
  shared: z.array(z.string()),
  onlyA: z.array(z.string()),
  onlyB: z.array(z.string()),
  changedDependencies: z.array(z.string()),
  newDecisions: z.array(z.string()),
  newQuestions: z.array(z.string()),
  newRisks: z.array(z.string()),
  newAcceptance: z.array(z.string()),
});

export const scenarioSchema = z.object({
  id: z.string().min(1),
  projectId: z.string().min(1),
  decisionId: z.string().min(1),
  valueA: z.string().min(1).max(200),
  valueB: z.string().min(1).max(200),
  planA: planSchema,
  planB: planSchema,
  diff: scenarioDiffSchema,
  status: z.enum(scenarioStatuses),
  origin: z.enum(["ai", "template", "rules"]),
  createdAt: z.string().min(1),
});

export const admissionSchema = z.object({
  id: z.string().min(1),
  kind: z.enum(admissionKinds),
  at: z.string().min(1),
  title: z.string().max(160),
  detail: z.string().max(600),
  quote: z.string().max(1200).nullable(),
  actor: z.string().max(80),
});

export const projectSchema = z.object({
  schemaVersion: z.literal(1),
  id: z.string().min(1),
  name: z.string().min(1).max(120),
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1),
  sampleKey: z.string().min(1).max(40).nullable(),
  engine: z.enum(["gemini", "groq", "rules", "sample"]).nullable(),
  messages: z.array(messageSchema),
  nodes: z.array(nodeSchema),
  edges: z.array(edgeSchema),
  baselines: z.array(baselineSchema),
  proposals: z.array(changeProposalSchema),
  scenarios: z.array(scenarioSchema),
  admissions: z.array(admissionSchema),
});

export type Evidence = z.infer<typeof evidenceSchema>;
export type NodeHistory = z.infer<typeof nodeHistorySchema>;
export type ScopeNode = z.infer<typeof nodeSchema>;
export type ScopeEdge = z.infer<typeof edgeSchema>;
export type Message = z.infer<typeof messageSchema>;
export type GraphSnapshot = z.infer<typeof graphSnapshotSchema>;
export type Approval = z.infer<typeof approvalSchema>;
export type Baseline = z.infer<typeof baselineSchema>;
export type Change = z.infer<typeof changeSchema>;
export type Impact = z.infer<typeof impactSchema>;
export type ChangeProposal = z.infer<typeof changeProposalSchema>;
export type Plan = z.infer<typeof planSchema>;
export type ScenarioDiff = z.infer<typeof scenarioDiffSchema>;
export type Scenario = z.infer<typeof scenarioSchema>;
export type Admission = z.infer<typeof admissionSchema>;
export type Project = z.infer<typeof projectSchema>;

export interface ScopeGraph {
  messages: Message[];
  nodes: ScopeNode[];
  edges: ScopeEdge[];
}

export function graphOf(project: Project): ScopeGraph {
  return { messages: project.messages, nodes: project.nodes, edges: project.edges };
}
