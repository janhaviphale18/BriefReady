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

export const changeTypes = ["addition", "removal", "modification", "contradiction", "deferral"] as const;

export const proposalStatuses = [
  "pending",
  "accepted",
  "rejected",
  "clarification_requested",
  "deferred",
  "edited",
  "superseded",
] as const;

export const supportLevels = ["supported", "unclear", "contradicted", "unchecked"] as const;
export const supportSources = ["ai", "rules", "none"] as const;

export const scenarioTags = ["a", "b", "shared"] as const;

export const scenarioStatuses = ["draft", "chosen_a", "chosen_b", "rejected", "needs_client"] as const;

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
export type SupportLevel = (typeof supportLevels)[number];
export type SupportSource = (typeof supportSources)[number];
