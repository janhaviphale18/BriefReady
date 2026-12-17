import type { DraftFact } from "./factDraft.js";
import { decisionKeyFor, keyForItem, keysInText, makeDraft, titleFor } from "./factDraft.js";
import { hasNegation, type TextSegment } from "./factText.js";

const openPattern =
  /\b(not decided|haven't decided|have not decided|still undecided|undecided|not sure|unsure|not finalised|not finalized|not settled|tbd|to be decided|to be confirmed|whether)\b/i;

const filler =
  /^(?:about|on|of|if|whether|that|what|which|who|how|when|where|we|i|they|you|should|would|could|will|want|need|to|a|an|the|provide|supply|offer|use|have|do|does|get)\b[\s,]*/i;

function cleanTail(value: string): string {
  let text = value.trim().replace(/^[,\s]+/, "");
  let changed = true;
  while (changed) {
    changed = false;
    const next = text.replace(filler, "");
    if (next !== text) {
      text = next;
      changed = true;
    }
  }
  return text.trim();
}

function unclearReason(text: string): string {
  if (/\bdefer|later|not now|next phase|revisit|postpone\b/i.test(text)) {
    return "The client deferred this decision.";
  }
  return "The client states this is not decided yet.";
}

function openFacts(clause: TextSegment): DraftFact[] | null {
  const match = clause.text.match(openPattern);
  if (!match) return null;
  const tail = clause.text.slice((match.index ?? 0) + match[0].length);
  const cleaned = cleanTail(tail) || clause.text;
  const keys = keysInText(cleaned);
  const facts: DraftFact[] = [];
  const reason = unclearReason(clause.text);
  const valueFor = (key: string) => `${titleFor(key)} not decided`;

  if (keys.includes("adminPlatform")) {
    const wantsCms = /\bcms\b|\bwordpress\b/i.test(clause.text);
    const wantsDashboard = /\bdashboard\b/i.test(clause.text);
    if (wantsCms && wantsDashboard) {
      facts.push(
        makeDraft("admin", "Confirmed", "A content admin the client can use", clause, "The client wants an admin but has not chosen the platform."),
      );
      facts.push(
        makeDraft("adminPlatform", "Unclear", "CMS or dashboard, still undecided", clause, reason),
      );
    } else {
      facts.push(makeDraft("admin", "Unclear", valueFor("admin"), clause, reason));
      facts.push(makeDraft("adminPlatform", "Unclear", valueFor("adminPlatform"), clause, reason));
    }
  }

  for (const key of keys) {
    if (key === "adminPlatform") continue;
    if (key === "writtenContent" && /\bprivacy\b/i.test(clause.text) && !/\bfinal written|written content\b/i.test(clause.text)) {
      continue;
    }
    facts.push(makeDraft(key, "Unclear", valueFor(key), clause, reason));
  }

  if (facts.length === 0) {
    const fallbackTail = cleaned.replace(/[.!?]+$/, "").trim();
    if (fallbackTail.length >= 3 && fallbackTail.length <= 80) {
      const key = `open-${fallbackTail.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`;
      facts.push(
        makeDraft(key, "Unclear", `${fallbackTail} not decided`, clause, reason, {
          title: fallbackTail.charAt(0).toUpperCase() + fallbackTail.slice(1),
          decisionKey: "other",
        }),
      );
    }
  }
  return facts.length > 0 ? facts : null;
}

const deferralPattern =
  /\b(defer|deferred|deferring|postpone|postponed|hold off|push (?:it |this )?back|next phase|phase (?:two|2)|revisit|come back to|park it|shelve|wait until|not now|not yet|later)\b|\bafter (?:the )?launch\b/i;

function isDeferral(text: string): boolean {
  if (/\b(updates?|changes?|support|maintenance|edits?)\b[^.!?]{0,24}\bafter (?:the )?launch\b/i.test(text)) {
    return false;
  }
  return deferralPattern.test(text);
}

function deferralFacts(clause: TextSegment): DraftFact[] | null {
  if (!isDeferral(clause.text)) return null;
  const keys = keysInText(clause.text);
  if (keys.length === 0) return null;
  return keys.map((key) =>
    makeDraft(key, "Deferred", `${titleFor(key)} deferred`, clause, "The client deferred this decision."),
  );
}

const decidedPattern =
  /\b(?:we|i)(?:'ve| have)?\s+(?:now\s+)?(?:decided|settled|agreed|chosen|picked)\b/i;
const outcomePattern =
  /\b(online|offline|enquiry|enquire|slot|live|calendar|collection|delivery|deposit|card|cash|transfer|account|shop|store|checkout)\b/i;

function clarificationFacts(clause: TextSegment): DraftFact[] | null {
  if (!decidedPattern.test(clause.text)) return null;
  if (outcomePattern.test(clause.text)) return null;
  const key = keyForItem(clause.text) ?? "ordering";
  return [
    makeDraft(
      key,
      "Unclear",
      "Outcome not stated",
      clause,
      "The client says this is decided but does not state which outcome.",
    ),
  ];
}

function excludedValue(key: string): string {
  switch (key) {
    case "onlinePayment":
      return "No online payment";
    case "onlineDeposit":
      return "No online deposit";
    case "booking":
      return "No online booking";
    case "ordering":
      return "No online ordering";
    case "shop":
      return "No online shop";
    case "delivery":
      return "No delivery";
    case "accounts":
      return "No customer accounts";
    case "notifications":
      return "No automatic notifications";
    case "cancellation":
      return "No customer cancellation";
    case "updates":
      return "No update service";
    case "maintenance":
      return "No maintenance";
    case "hosting":
      return "Hosting not required";
    case "domain":
      return "No domain work";
    case "domainPurchase":
      return "No new domain purchase";
    case "contact":
      return "No contact form";
    case "privacy":
      return "No privacy or legal pages";
    case "placeholders":
      return "No placeholder content";
    case "admin":
    case "adminPlatform":
      return "No content admin";
    case "content":
      return "No content supplied";
    case "writtenContent":
      return "No written copy";
    case "page":
    case "pages":
      return "No pages";
    case "style":
      return "No visual direction set";
    default:
      return `No ${titleFor(key).toLowerCase()}`;
  }
}

function exclusionFacts(clause: TextSegment): DraftFact[] | null {
  if (/^\s*no\b\s*[,;:]/i.test(clause.text)) return null;
  if (/\bno problem\b/i.test(clause.text)) return null;
  if (!hasNegation(clause.text)) return null;

  if (
    /\b(purchase|purchasing|buy|buying|transfer|transferring)\b/i.test(clause.text) &&
    /\b(domain|ownership)\b/i.test(clause.text)
  ) {
    return [
      makeDraft(
        "domainPurchase",
        "Excluded",
        "No new domain purchase",
        clause,
        "The client rules out buying a domain or transferring ownership.",
      ),
    ];
  }

  const keys = keysInText(clause.text).map((key) => (key === "adminPlatform" ? "admin" : key));
  const facts: DraftFact[] = [];
  for (const key of keys) {
    const definition = decisionKeyFor(key);
    facts.push(
      makeDraft(key, "Excluded", excludedValue(key), clause, "The client explicitly rules this out.", {
        decisionKey: definition,
      }),
    );
  }
  return facts.length > 0 ? facts : null;
}

export function intentFacts(clause: TextSegment): { facts: DraftFact[]; consumed: boolean } {
  const open = openFacts(clause);
  if (open) return { facts: open, consumed: true };
  const deferred = deferralFacts(clause);
  if (deferred) return { facts: deferred, consumed: true };
  const clarification = clarificationFacts(clause);
  if (clarification) return { facts: clarification, consumed: true };
  const exclusions = exclusionFacts(clause);
  if (exclusions) return { facts: exclusions, consumed: true };
  return { facts: [], consumed: false };
}
