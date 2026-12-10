import type { Proposal } from "../types.js";
import type { ReplyDraft, ReplyRequest } from "../schemas/index.js";
import { decisionByKey } from "../domain/decisions.js";
import { isBareAffirmation, buildProposal } from "./proposal.js";
import { valueForDecision } from "../domain/rules.js";
import { hasHedge, hasNegation, locateQuote } from "../domain/text.js";

function checkStatus(status: Proposal["after"]["status"], quote: string): Proposal["after"]["status"] {
  const normalized = quote.replace(/^\s*no\s*[,;:]\s*/i, "");
  if (hasHedge(normalized)) return "Unclear";
  if (status === "Confirmed" && hasNegation(normalized)) return "Unclear";
  if (status === "Excluded" && !hasNegation(normalized) && !/\b(out of scope|remove|exclude)\b/i.test(normalized)) {
    return "Unclear";
  }
  return status;
}

export function validateReply(
  reply: string,
  current: ReplyRequest["requirements"],
  draft: ReplyDraft,
  engine: "gemini" | "rules",
): { proposals: Proposal[]; notice: string } {
  if (isBareAffirmation(reply)) {
    return {
      proposals: [],
      notice: "A bare yes changes nothing. Ask the client to state which outcome they agree to.",
    };
  }

  const beforeByKey = new Map(current.map((requirement) => [requirement.decisionKey, requirement]));
  const seen = new Set<string>();
  const proposals: Proposal[] = [];
  const rejectedPrior = /^\s*no\b/i.test(reply);

  for (const item of draft.proposals) {
    if (seen.has(item.decisionKey)) continue;
    const decision = decisionByKey.get(item.decisionKey);
    if (!decision || item.status === "Missing") continue;
    const located = locateQuote(reply, item.quote);
    if (!located) continue;
    const quote = located.text;
    const afterStatus = checkStatus(item.status, quote);
    const before = beforeByKey.get(item.decisionKey);
    const beforeStatus = before?.status ?? "Missing";
    const beforeValue = before && before.status !== "Missing" ? before.value : "Not decided";
    const afterValue = valueForDecision(item.decisionKey, quote, afterStatus);
    const proposal = buildProposal({
      decisionKey: item.decisionKey,
      title: decision.title,
      before: { status: beforeStatus, value: beforeValue },
      afterStatus,
      afterValue,
      quote,
      reason:
        afterStatus === "Confirmed"
          ? "The client's reply states this directly."
          : afterStatus === "Excluded"
            ? "The reply explicitly rules this out."
            : "The reply is hedged or does not state a definite outcome.",
      rejectedPrior,
      source: engine,
    });
    proposals.push(proposal);
    seen.add(item.decisionKey);
    if (proposals.length >= 8) break;
  }

  return {
    proposals,
    notice:
      proposals.length > 0
        ? ""
        : "No usable decision found. Keep the reply and ask the client to state the outcome in a full sentence.",
  };
}
