import { z } from "zod";
import {
  admissionKinds,
  changeTypes,
  edgeTypes,
  evidenceStatuses,
  messageKinds,
  nodeOrigins,
  nodeStatuses,
  nodeTypes,
  proposalStatuses,
  scenarioStatuses,
  scenarioTags,
  supportLevels,
  supportSources,
} from "./constants";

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
    "reapproved",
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
  decisionKey: z.string().min(1).max(60).nullable(),
  createdAt: z.string().min(1),
  history: z.array(nodeHistorySchema).max(60),
  normalised: z.string().max(80).optional(),
  support: z.enum(supportLevels).optional(),
  supportSource: z.enum(supportSources).optional(),
  supportReason: z.string().max(400).optional(),
  supportUncovered: z.string().max(300).optional(),
  refinement: z.boolean().optional(),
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
  text: z.string().min(1).max(20000),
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
  proposedKey: z.string().max(60).nullable().optional(),
  detail: z.string().max(800).optional(),
  normalised: z.string().max(80).optional(),
  support: z.enum(supportLevels).optional(),
  supportSource: z.enum(supportSources).optional(),
  supportReason: z.string().max(400).optional(),
  supportUncovered: z.string().max(300).optional(),
  refinement: z.boolean().optional(),
});

export const impactSchema = z.object({
  deliverables: z.array(z.string()),
  dependencies: z.array(z.string()),
  openDecisions: z.array(z.string()),
  acceptance: z.array(z.string()),
  questions: z.array(z.string()),
  affectedNodeIds: z.array(z.string()),
});

export const planSchema = z.object({
  value: z.string().min(1).max(200),
  source: z.enum(["template", "ai", "rules"]).default("template"),
  deliverables: z.array(z.string().max(120)),
  requirements: z.array(z.string().max(160)),
  dependencies: z.array(z.string().max(120)),
  technicalDecisions: z.array(z.string().max(160)),
  newDecisions: z.array(z.string().max(160)).default([]),
  questions: z.array(z.string().max(200)),
  risks: z.array(z.string().max(200)),
  constraints: z.array(z.string().max(200)),
  acceptance: z.array(z.string().max(200)),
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
  kind: z.string().max(40).optional(),
  planDecisionId: z.string().optional(),
  planTag: z.enum(["a", "b"]).optional(),
  plan: planSchema.optional(),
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
  sourceLabel: z.string().max(120).default(""),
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

export const openItemSchema = z.object({
  key: z.string().min(1).max(60),
  decisionKey: z.string().min(1).max(60),
  title: z.string().max(160),
  kind: z.enum(["open", "missing", "deferred", "exclusion_conflict", "clarification"]),
  status: z.enum(["Confirmed", "Unclear", "Missing", "Excluded", "Deferred"]),
  quote: z.string().max(1200),
  reason: z.string().max(400),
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
  openItems: z.array(openItemSchema).max(60).default([]),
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
export type OpenItem = z.infer<typeof openItemSchema>;
export type Project = z.infer<typeof projectSchema>;
