import type { ClaimScope, ReplyPatchKind, ReplyNodeContext } from "../types.js";

export interface ClassifyInput {
  target: ReplyNodeContext | null;
  category: string;
  title: string;
  quote: string;
  value: string;
  afterStatus: string;
  scope: ClaimScope;
  reason: string;
  kindHint?: string;
  rejectedPrior?: boolean;
}

export interface ClassifyOutcome {
  kind: ReplyPatchKind;
  warnings: string[];
  conflict: boolean;
  refinement: boolean;
}

const fillers =
  /\b(the|a|an|we|our|site|website|should|will|would|want|need|to|be|in|on|by|for|is|are|it|that|this|have|has|decided|now|please|can|could|must|planned|plan|at|as|of|with|and)\b/gi;
const reversalPattern = /\b(no|not|never|stop|don't|do not|actually|cancel|remove|instead|rather)\b/i;
const hedgePattern = /\b(maybe|might|possibly|perhaps|probably|ideally|soon|asap|later|eventually|sometime|not sure|unsure|flexible|yet)\b/i;
const datePattern =
  /\b(january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|oct|nov|dec)\b|\b\d{1,2}(?:st|nd|rd|th)?\b/i;

export function normaliseMeaning(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(fillers, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function claimStatusToNode(status: string): string {
  if (status === "stated") return "stated";
  if (status === "excluded") return "excluded";
  if (status === "deferred") return "deferred";
  return "open";
}

export function classifyReplyPatch(input: ClassifyInput): ClassifyOutcome {
  const quote = input.quote.trim();
  const value = input.value.trim();
  const afterStatus = claimStatusToNode(input.afterStatus);
  if (!quote || !value) return { kind: "no-change", warnings: [], conflict: false, refinement: false };

  const target = input.target;
  const warnings: string[] = [];
  if (!target) {
    return { kind: "addition", warnings, conflict: false, refinement: false };
  }

  const beforeStatus = target.status;
  const beforeValue = target.detail;
  const beforeNorm = normaliseMeaning(beforeValue);
  const afterNorm = normaliseMeaning(value);
  const sameValue = beforeNorm.length > 0 && beforeNorm === afterNorm;
  const sameStatus =
    beforeStatus === afterStatus || (beforeStatus === "approved" && afterStatus === "stated");

  const reversal = reversalPattern.test(quote);
  const hedged = hedgePattern.test(quote);
  const dateLike = datePattern.test(beforeValue) && datePattern.test(value);
  const subset = beforeNorm.length > 2 && afterNorm.length > 2 && (beforeNorm.includes(afterNorm) || afterNorm.includes(beforeNorm));
  const refinement = afterStatus === "stated" && (dateLike || subset);

  warnings.push(...(input.rejectedPrior ? ["A previous change for this item was rejected. Confirm the new wording explicitly."] : []));

  if (sameValue && sameStatus) {
    return { kind: "reconfirmation", warnings, conflict: false, refinement: false };
  }

  if (afterStatus === "excluded") {
    if (beforeStatus === "excluded") {
      return { kind: "reconfirmation", warnings, conflict: false, refinement: false };
    }
    if (beforeStatus === "approved") {
      warnings.push(`Removes "${target.title}" from its prior approved status. Accept and re-approve keeps the prior approval history.`);
    }
    return { kind: "removal", warnings, conflict: false, refinement: false };
  }

  if (afterStatus === "deferred") {
    if (beforeStatus === "deferred") {
      return { kind: "reconfirmation", warnings, conflict: false, refinement: false };
    }
    if (beforeStatus === "approved") {
      warnings.push(`Defers "${target.title}" from its prior approved status. Accept and re-approve keeps the prior approval history.`);
    }
    return { kind: "deferral", warnings, conflict: false, refinement: false };
  }

  if (afterStatus === "open") {
    if (beforeStatus === "open" && sameValue) {
      return { kind: "reconfirmation", warnings, conflict: false, refinement: false };
    }
    if (hedged || beforeStatus === "stated" || beforeStatus === "approved") {
      warnings.push(`Clarification needed for "${target.title}". The reply does not settle an outcome.`);
      return { kind: "clarification-needed", warnings, conflict: false, refinement: false };
    }
    return { kind: "modification", warnings, conflict: false, refinement: false };
  }

  if (beforeStatus === "excluded") {
    warnings.push(`Reversed "${target.title}" from its prior excluded status.`);
    return { kind: "contradiction", warnings, conflict: true, refinement: false };
  }

  if (beforeStatus === "approved") {
    warnings.push(`This changes an approved item. Accept and re-approve keeps the prior approval history.`);
    if (reversal) {
      warnings.push(`Reversed "${target.title}" from its prior approved status.`);
      return { kind: "contradiction", warnings, conflict: true, refinement: false };
    }
    return { kind: refinement ? "refinement" : "modification", warnings, conflict: false, refinement };
  }

  if (reversal && beforeStatus === "stated") {
    warnings.push(`Reversed "${target.title}" from its prior stated wording.`);
    return { kind: "contradiction", warnings, conflict: true, refinement: false };
  }

  if (beforeStatus === "open" || beforeStatus === "proposed" || beforeStatus === "conflicted" || beforeStatus === "deferred") {
    if (reversal) {
      warnings.push(`Reversed "${target.title}" from its prior ${beforeStatus} status.`);
      return { kind: "contradiction", warnings, conflict: true, refinement: false };
    }
    return { kind: "modification", warnings, conflict: beforeStatus === "conflicted", refinement: false };
  }

  if (beforeStatus === "stated") {
    return { kind: refinement ? "refinement" : "modification", warnings, conflict: false, refinement };
  }

  return { kind: "modification", warnings, conflict: false, refinement };
}

export function applyVerifierSupport(
  status: string,
  support: "yes" | "partly" | "no",
): { status: string; canApprove: boolean } {
  if (support === "yes") return { status, canApprove: status !== "excluded" && status !== "deferred" };
  return { status: status === "excluded" || status === "deferred" ? status : "open", canApprove: false };
}
