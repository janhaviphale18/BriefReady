import type { Engine, Proposal, Status } from "../types.js";
import type { RequirementDraft } from "../schemas/index.js";
import { decisionByKey } from "../domain/decisions.js";

export function isBareAffirmation(reply: string): boolean {
  const normalized = reply
    .toLowerCase()
    .replace(/[’']/g, "'")
    .replace(/[^a-z\s,]/g, " ")
    .replace(/\s+/g, " ")
    .replace(/^[,\s]+|[,\s]+$/g, "")
    .trim();
  return /^(yes|yeah|yep|ok|okay|sure|sounds good|that works|yes that works|perfect|great|agreed|correct|no problem|fine|thanks|thank you|thankyou|many thanks|cheers|all good)[,\s]*(that works|thanks|thank you|great|perfect|agreed|correct|all good)?$/.test(
    normalized,
  );
}

export interface ProposalContext {
  decisionKey: RequirementDraft["decisionKey"];
  title: string;
  before: { status: Status; value: string };
  afterStatus: Status;
  afterValue: string;
  quote: string;
  reason: string;
  rejectedPrior: boolean;
  source: Engine;
}

export function buildProposal(context: ProposalContext): Proposal {
  const conflict =
    (context.before.status === "Confirmed" &&
      (context.afterStatus === "Excluded" ||
        (context.afterStatus === "Confirmed" &&
          context.before.value.trim().toLowerCase() !== context.afterValue.trim().toLowerCase()))) ||
    (context.before.status === "Excluded" && context.afterStatus === "Confirmed");

  const warnings: string[] = [];
  if (conflict) {
    warnings.push(`This conflicts with the confirmed value “${context.before.value}”. Nothing is overwritten until you approve.`);
  }
  if (context.afterStatus === "Unclear") {
    warnings.push("Hedged or incomplete wording keeps this open. Ask a follow-up question.");
  }
  if (context.afterStatus === "Deferred") {
    warnings.push("This is deferred. It stays open instead of being settled.");
  }
  if (context.afterStatus === "Excluded" && !/\b(no|not|never|without|don't|don’t|do not|won't|will not|isn't|is not)\b/i.test(context.quote)) {
    warnings.push("An exclusion needs explicit negative wording. This has been kept open.");
  }
  if (context.rejectedPrior) {
    warnings.push("The reply opens by rejecting something. Confirm exactly what was rejected before counting it as settled.");
  }

  const finalStatus =
    context.afterStatus === "Excluded" &&
    !/\b(no|not|never|without|don't|don’t|do not|won't|will not|isn't|is not)\b/i.test(context.quote)
      ? "Unclear"
      : context.afterStatus;

  return {
    id: crypto.randomUUID(),
    decisionKey: context.decisionKey,
    title: context.title,
    before: context.before,
    after: { status: finalStatus, value: context.afterValue },
    quote: context.quote,
    reason: context.reason,
    warnings,
    conflict,
    followUp:
      finalStatus === "Unclear" || finalStatus === "Deferred"
        ? (decisionByKey.get(context.decisionKey)?.question ?? "Ask the client to state the outcome.")
        : null,
    rejectedPrior: context.rejectedPrior,
    source: context.source,
    createdAt: new Date().toISOString(),
  };
}
