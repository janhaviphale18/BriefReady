import type { DraftFact } from "./factDraft.js";
import { makeDraft } from "./factDraft.js";
import { exactDatePattern, matchDatePhrase, type TextSegment } from "./factText.js";

const months =
  "january|february|march|april|may|june|july|august|september|october|november|december";
const monthWithPrep = new RegExp(
  `\\b(?:by|before|in|on|from|until|starting|around|for)\\s+(?:the\\s+)?(${months})\\b`,
  "i",
);
const monthCap = new RegExp(
  `\\b(${months
    .split("|")
    .map((month) => month.charAt(0).toUpperCase() + month.slice(1))
    .join("|")})\\b`,
);

function titleWord(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();
}

function dateKind(text: string): "launch" | "reviewDate" | "promotionDate" {
  if (/\b(review|feedback|check in|check-in|catch up|sign off)\b/i.test(text)) return "reviewDate";
  if (/\b(promot|marketing|campaign|advertis|announcement|announce)\b/i.test(text)) return "promotionDate";
  return "launch";
}

function launchValue(text: string, date: string, normalised: string): string {
  const before = text.slice(0, text.search(exactDatePattern)).toLowerCase();
  const preposition = before.match(/\b(before|by|on|in|from|around|during|until|starting|for)\s+(?:the\s+)?$/)?.[1];
  if (preposition === "before") return `Before ${normalised}`;
  if (preposition === "by") return `Launch by ${normalised}`;
  if (preposition === "in") return `Launch in ${normalised}`;
  if (preposition === "from") return `Launch from ${normalised}`;
  return `Launch on ${normalised}`;
}

function monthOnlyValue(text: string, month: string, normalised: string): string {
  const lower = text.toLowerCase();
  if (new RegExp(`\\bbefore\\s+(?:the\\s+)?${month}\\b`, "i").test(lower)) return `Before ${normalised}`;
  if (new RegExp(`\\bby\\s+(?:the\\s+)?${month}\\b`, "i").test(lower)) return `Launch by ${normalised}`;
  if (new RegExp(`\\bon\\s+(?:the\\s+)?${month}\\b`, "i").test(lower)) return `Launch on ${normalised}`;
  return `Launch in ${normalised}`;
}

function dateFacts(clause: TextSegment): DraftFact[] {
  const text = clause.text;
  const kind = dateKind(text);
  const reviewLike = kind === "reviewDate" || kind === "promotionDate";
  const launchWords = /\b(launch|go live|goes live|live|ready|deadline|due|release|ship|deliver|website|site)\b/i.test(text);
  const classContext = /\b(class|workshop|course|session|term|lesson)\b/i.test(text);

  if (exactDatePattern.test(text)) {
    const matched = matchDatePhrase(text);
    if (matched) {
      const normalised = matched.normalised;
      if (kind === "reviewDate") {
        return [
          makeDraft("reviewDate", "Confirmed", `Review by ${normalised}`, clause, "The client gave a review date.", {
            normalised,
          }),
        ];
      }
      if (kind === "promotionDate") {
        return [
          makeDraft("promotionDate", "Confirmed", `Promote from ${normalised}`, clause, "The client gave a promotion date.", {
            normalised,
          }),
        ];
      }
      if (!launchWords && classContext) return [];
      return [
        makeDraft("launch", "Confirmed", launchValue(text, matched.phrase, normalised), clause, "The client gave an exact launch date.", {
          normalised,
        }),
      ];
    }
  }

  const monthMatch = text.match(monthWithPrep) ?? text.match(monthCap);
  const monthName = monthMatch?.[1];
  if (monthName) {
    const normalised = titleWord(monthName);
    if (kind === "reviewDate") {
      return [makeDraft("reviewDate", "Confirmed", `Review in ${normalised}`, clause, "The client gave a review month.", { normalised })];
    }
    if (kind === "promotionDate") {
      return [makeDraft("promotionDate", "Confirmed", `Promote from ${normalised}`, clause, "The client gave a promotion month.", { normalised })];
    }
    if (!launchWords && classContext) return [];
    return [
      makeDraft("launch", "Confirmed", monthOnlyValue(text, monthName, normalised), clause, "The client gave a launch month.", {
        normalised,
      }),
    ];
  }

  if (/\b(soon|asap|a\.s\.a\.p|shortly|quickly|in time for|before the wedding season|before summer|before christmas|next (?:week|month)|this (?:week|month)|end of (?:the )?(?:week|month|year)|after the holidays)\b/i.test(text)) {
    return [
      makeDraft(
        "launch",
        "Unclear",
        "A launch date",
        clause,
        "The deadline is relative and has no exact date. The exact launch day is open.",
        { normalised: "" },
      ),
    ];
  }

  if (/\b(launch|go live|deadline|release date)\b/i.test(text) && /\b(date|when|deadline)\b/i.test(text)) {
    return [makeDraft("launch", "Unclear", "A launch date", clause, "The request mentions a deadline but gives no date.")];
  }

  if (reviewLike && /\b(review|feedback|check in|catch up|sign off|promot|marketing|campaign|advertis)\b/i.test(text)) {
    return [];
  }

  return [];
}

export function dateRules(clause: TextSegment): DraftFact[] {
  return dateFacts(clause);
}
