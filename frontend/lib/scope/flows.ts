import { analyzeRequest, readReply } from "../api";
import { decisionKeys, type DecisionKey, type ReplyContext } from "../types";
import { buildProjectFromAnalysis } from "./build";
import { proposalFromLegacy, proposalFromScopeChange, replyMessageIdFor } from "./changes";
import { isManualExclusion, keyOf } from "./exclusions";
import { admissionId } from "./ids";
import type { NodeStatus, Project, ScopeNode } from "./model";
import { nowIso } from "./project";
import { locateQuote } from "./quote";

export function legacyStatusFor(status: NodeStatus): "Confirmed" | "Unclear" | "Missing" | "Excluded" | "Deferred" {
  if (status === "approved" || status === "stated") return "Confirmed";
  if (status === "excluded") return "Excluded";
  if (status === "deferred") return "Deferred";
  return "Unclear";
}

function decisionNodes(project: Project): ScopeNode[] {
  return project.nodes.filter((node) => node.type === "decision" && node.decisionKey !== null);
}

const legacyKeys = new Set<string>(decisionKeys);

function isLegacyKey(key: string): key is DecisionKey {
  return legacyKeys.has(key);
}

function contextFor(project: Project): ReplyContext {
  return {
    facts: decisionNodes(project).map((node) => ({
      key: keyOf(node),
      decisionKey: node.decisionKey ?? keyOf(node),
      title: node.title,
      status: legacyStatusFor(node.status),
      value: node.detail,
      quote: node.evidence?.quote ?? "",
      start: node.evidence?.start ?? 0,
      end: node.evidence?.end ?? 0,
      reason: node.history.at(-1)?.note ?? "",
      ...(node.normalised ? { normalised: node.normalised } : {}),
    })),
    messages: project.messages.map((message) => ({ role: message.kind, text: message.text })),
    exclusions: project.nodes.filter(isManualExclusion).map((node) => ({ key: keyOf(node), title: node.title })),
    deferred: project.nodes
      .filter((node) => node.status === "deferred")
      .map((node) => ({ key: keyOf(node), title: node.title })),
  };
}

export async function analyseIntoProject(
  text: string,
  actor: string,
): Promise<{ project: Project; notice: string }> {
  const result = await analyzeRequest(text);
  const project = buildProjectFromAnalysis(text, result, actor);
  return {
    project,
    notice: result.sample
      ? "Sample request checked. This is a rules result, not an AI call on your text."
      : `Checked with ${result.engine}. Every quote is marked verified or missing.`,
  };
}

export async function readReplyIntoProject(
  project: Project,
  reply: string,
  actor: string,
): Promise<{ project: Project; count: number; notice: string }> {
  const request = project.messages.find((message) => message.kind === "request")?.text ?? "";
  const decisions = decisionNodes(project)
    .filter((node) => node.decisionKey !== null && isLegacyKey(node.decisionKey))
    .slice(0, 13)
    .map((node) => ({
      decisionKey: node.decisionKey as DecisionKey,
      status: legacyStatusFor(node.status),
      value: node.detail,
    }));
  const result = await readReply(request, reply, decisions, contextFor(project));
  const at = result.readAt || nowIso();
  const occurrence = project.messages.filter((message) => message.kind === "reply").length;
  const messageId = replyMessageIdFor(reply, occurrence);
  const withMessage: Project = {
    ...project,
    messages: [
      ...project.messages,
      { id: messageId, kind: "reply", text: reply, receivedAt: at, sampleKey: null },
    ],
  };
  const manual = new Set(project.nodes.filter(isManualExclusion).map(keyOf));
  const changes = (result.scopeChanges ?? []).filter((change) => !manual.has(change.key));
  const proposals =
    changes.length > 0
      ? changes.map((change, index) => proposalFromScopeChange(withMessage, change, messageId, index))
      : result.proposals.map((proposal, index) =>
          proposalFromLegacy(withMessage, proposal, messageId, index),
        );
  const openItems = result.openItems ?? [];
  const next: Project = {
    ...withMessage,
    proposals: [...withMessage.proposals, ...proposals],
    openItems,
    admissions: [
      ...withMessage.admissions,
      {
        id: admissionId("reply", at, messageId),
        kind: "reply",
        at,
        title: "Client reply read",
        detail: `${proposals.length} change${proposals.length === 1 ? "" : "s"} proposed, ${openItems.length} open item${
          openItems.length === 1 ? "" : "s"
        } carried forward.`,
        quote: reply.slice(0, 1200),
        actor,
      },
    ],
    updatedAt: at,
  };
  const conflict = openItems.filter((item) => item.kind === "exclusion_conflict").length;
  const clarifications = openItems.filter((item) => item.kind === "clarification").length;
  const deferrals = openItems.filter((item) => item.kind === "deferred").length;
  const notice =
    proposals.length > 0
      ? `${proposals.length} change${proposals.length === 1 ? "" : "s"} waiting for your decision.`
      : conflict > 0
        ? `${conflict} reply item matches something you excluded. Nothing was reopened. Check the open items.`
        : clarifications > 0
          ? `${clarifications} decision${clarifications === 1 ? "" : "s"} named without an outcome. Ask which option applies.`
          : deferrals > 0
            ? `${deferrals} topic${deferrals === 1 ? "" : "s"} deferred. Nothing was changed until you accept a deferral.`
            : result.notice || "No usable change was found in that reply.";
  return {
    project: next,
    count: proposals.length,
    notice,
  };
}

export function refreshEvidenceInProject(
  project: Project,
  id: string,
): { project: Project; message: string } | { error: string } {
  const node = project.nodes.find((item) => item.id === id);
  if (!node?.evidence) return { error: "That node has no quote to re-check." };
  const message = project.messages.find((item) => item.id === node.evidence?.messageId);
  if (!message) return { error: "The source message is missing, so the quote cannot be checked." };
  const at = nowIso();
  const located = locateQuote(message.text, node.evidence.quote);
  const evidence = located
    ? { ...node.evidence, start: located.start, end: located.end, status: "verified" as const }
    : { ...node.evidence, status: "unverified" as const };
  const nodes = project.nodes.map((item) =>
    item.id === id
      ? {
          ...item,
          evidence,
          history: [
            ...item.history,
            {
              at,
              action: "evidence_added" as const,
              note: located ? "Quote located in the source message." : "Quote not found in the source message.",
              fromStatus: null,
              toStatus: null,
            },
          ].slice(-60),
        }
      : item,
  );
  return {
    project: { ...project, nodes, updatedAt: at },
    message: located ? "Quote verified against the source." : "Quote could not be found. It stays unverified.",
  };
}
