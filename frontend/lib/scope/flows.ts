import { analyzeRequest, readReply, verifyClaims } from "../api";
import { admissionId, messageId } from "./ids";
import { applyVerification, buildProjectFromAnalysis } from "./build";
import { proposalFromPatch } from "./changes";
import { isManualExclusion } from "./exclusions";
import type { NodeStatus, OpenItem, Project, ScopeNode } from "./model";
import type { ReplyNodeInput, ReplyPatch } from "../types";
import { nowIso } from "./project";
import { locateQuote } from "./quote";

export function contextStatus(node: ScopeNode): string {
  return node.status;
}

function replyNodes(project: Project): ReplyNodeInput[] {
  return project.nodes.slice(0, 180).map((node) => ({
    id: node.id,
    type: node.type,
    title: node.title,
    detail: node.detail,
    status: node.status,
    category: node.decisionKey,
    quote: node.evidence?.quote ?? "",
  }));
}

function priorMessages(project: Project): Array<{ role: string; text: string }> {
  const messages: Array<{ role: string; text: string }> = project.messages.map((message) => ({
    role: message.kind,
    text: message.text,
  }));
  for (const proposal of project.proposals) {
    if (proposal.status !== "rejected") continue;
    const source = project.messages.find((message) => message.id === proposal.sourceMessageId);
    if (source) messages.push({ role: "rejected", text: source.text });
  }
  return messages.slice(-60);
}

export async function analyseIntoProject(
  text: string,
  actor: string,
): Promise<{ project: Project; notice: string }> {
  const result = await analyzeRequest(text);
  let project = buildProjectFromAnalysis(text, result, actor, result.analysedAt);
  let verifiedNotice = "";
  if (result.engine !== "rules" && !result.sample && result.claims.length > 0) {
    try {
      const verification = await verifyClaims(text, result.claims);
      project = applyVerification(project, verification.results, verification.checked, result.analysedAt);
      if (!verification.checked) verifiedNotice = " The verifier was not configured, so support shows Not checked.";
      else verifiedNotice = " Support labels come from one batched AI check of the quotes.";
    } catch {
      project = applyVerification(project, [], false, nowIso());
      verifiedNotice = " The verifier was unavailable, so support shows Not checked. No claim was downgraded.";
    }
  } else if (result.claims.length > 0) {
    verifiedNotice = " Rules mode does not run an AI verifier, so support shows Not checked.";
  }
  const notice = result.sample
    ? "Sample request checked with the limited rules fallback, not an AI call on your text."
    : `${result.claims.length} claim${result.claims.length === 1 ? "" : "s"} extracted. Nothing approved automatically.${verifiedNotice}`;
  return { project, notice };
}

function actionable(patch: ReplyPatch): boolean {
  return (
    patch.kind !== "reconfirmation" &&
    patch.kind !== "no-change" &&
    patch.kind !== "clarification-needed" &&
    patch.after.value.trim().length > 0
  );
}

function openItemsFor(patches: ReplyPatch[]): OpenItem[] {
  return patches
    .filter((patch) => patch.kind === "clarification-needed" || patch.kind === "contradiction" || patch.conflict)
    .slice(0, 8)
    .map((patch) => ({
      key: patch.targetNodeId ?? patch.id,
      decisionKey: patch.category || "other",
      title: patch.title,
      kind: patch.kind === "contradiction" || patch.conflict ? ("exclusion_conflict" as const) : ("clarification" as const),
      status: patch.kind === "contradiction" || patch.conflict ? ("Confirmed" as const) : ("Unclear" as const),
      quote: patch.quote.slice(0, 1200),
      reason:
        [patch.reason, ...patch.warnings].filter(Boolean).join(" ").slice(0, 400) ||
        "Ask the client to clarify.",
    }));
}

function dedupeOpenItems(items: OpenItem[]): OpenItem[] {
  const seen = new Set<string>();
  const result: OpenItem[] = [];
  for (const item of items.slice().reverse()) {
    const key = `${item.key}:${item.quote.trim()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(item);
  }
  return result.reverse().slice(-20);
}

export async function readClientMessageIntoProject(
  project: Project,
  text: string,
  actor: string,
  kind: "reply" | "change",
): Promise<{ project: Project; count: number; notice: string }> {
  const request = project.messages.find((message) => message.kind === "request")?.text ?? "";
  const normalized = text.replace(/\s+/g, " ").trim();
  const repeated = project.messages.some(
    (message) =>
      (message.kind === "reply" || message.kind === "change") &&
      message.text.replace(/\s+/g, " ").trim() === normalized,
  );
  if (repeated) {
    return { project, count: 0, notice: "This client message was already read. No duplicate proposal was created." };
  }
  const result = await readReply(request, text, replyNodes(project), priorMessages(project));
  const at = result.readAt || nowIso();
  const occurrence = project.messages.filter((message) => message.kind === kind).length;
  const sourceMessageId = messageId(kind, text, occurrence);
  const withMessage: Project = {
    ...project,
    messages: [...project.messages, { id: sourceMessageId, kind, text, receivedAt: at, sampleKey: null }],
  };
  const existingKeys = new Set(
    project.proposals.flatMap((proposal) =>
      proposal.changes.flatMap((change) =>
        change.targetNodeIds.map((id) => `${id}:${change.quote.replace(/\s+/g, " ").trim()}`),
      ),
    ),
  );
  const fresh = result.patches.filter((patch) => {
    if (!actionable(patch)) return false;
    const manual = patch.targetNodeId
      ? project.nodes.find((node) => node.id === patch.targetNodeId && isManualExclusion(node))
      : undefined;
    if (manual && patch.after.status === "stated") return false;
    const key = `${patch.targetNodeId ?? `new:${patch.category}:${patch.quote}`}:${patch.quote.replace(/\s+/g, " ").trim()}`;
    return !existingKeys.has(key);
  });
  const proposals = fresh.map((patch, index) => proposalFromPatch(withMessage, patch, sourceMessageId, index));
  const openItems = openItemsFor(result.patches);
  const clarificationCount = result.patches.filter((patch) => patch.kind === "clarification-needed").length;
  const reconfirmed = result.patches.filter((patch) => patch.kind === "reconfirmation").length;
  const next: Project = {
    ...withMessage,
    proposals: [...withMessage.proposals, ...proposals],
    openItems: dedupeOpenItems([...(withMessage.openItems ?? []), ...openItems]),
    admissions: [
      ...withMessage.admissions,
      {
        id: admissionId(kind, at, sourceMessageId),
        kind: kind === "change" ? "change" : "reply",
        at,
        title: kind === "change" ? "Client change request read" : "Client reply read",
        detail: `${proposals.length} proposal${proposals.length === 1 ? "" : "s"} waiting; ${reconfirmed} reconfirmation${
          reconfirmed === 1 ? "" : "s"
        }; nothing applied automatically.`,
        quote: text.slice(0, 1200),
        actor,
      },
    ],
    updatedAt: at,
  };
  const notice =
    proposals.length > 0
      ? `${proposals.length} change${proposals.length === 1 ? "" : "s"} waiting for your decision.`
      : reconfirmed > 0 && clarificationCount === 0
        ? "No scope change. The reply reconfirms existing wording, so no proposal was created."
        : clarificationCount > 0
          ? `${clarificationCount} item${clarificationCount === 1 ? "" : "s"} need clarification. Nothing changed.`
          : result.notice || "No usable change was found in that message.";
  return { project: next, count: proposals.length, notice };
}

export async function readReplyIntoProject(
  project: Project,
  reply: string,
  actor: string,
): Promise<{ project: Project; count: number; notice: string }> {
  return readClientMessageIntoProject(project, reply, actor, "reply");
}

export async function readChangeIntoProject(
  project: Project,
  text: string,
  actor: string,
): Promise<{ project: Project; count: number; notice: string }> {
  return readClientMessageIntoProject(project, text, actor, "change");
}

export function refreshEvidenceInProject(
  project: Project,
  id: string,
): { project: Project; message: string } | { error: string } {
  const node = project.nodes.find((item) => item.id === id);
  if (!node?.evidence) return { error: "That item has no quote to re-check." };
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
              note: located ? "Quote found in the source message." : "Quote not found in the source message.",
              fromStatus: null,
              toStatus: null,
            },
          ].slice(-60),
        }
      : item,
  );
  return {
    project: { ...project, nodes, updatedAt: at },
    message: located ? "Quote found in the source message." : "Quote not found. It stays unconfirmed.",
  };
}

export function isApprovedNode(node: ScopeNode, status: NodeStatus): boolean {
  return node.status === "approved" && status === "approved";
}
