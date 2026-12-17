export interface TextSegment {
  text: string;
  start: number;
  end: number;
}

const monthNames = [
  "january",
  "february",
  "march",
  "april",
  "may",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december",
];

export const monthPattern = monthNames.join("|");

export const exactDatePattern = new RegExp(
  `\\b(\\d{1,2}(?:st|nd|rd|th)?\\s+(?:${monthPattern})|(?:${monthPattern})\\s+\\d{1,2}(?:st|nd|rd|th)?|\\d{4}-\\d{2}-\\d{2})\\b`,
  "i",
);

export function titleCaseWords(value: string): string {
  return value
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((word, index) =>
      index === 0
        ? word.charAt(0).toUpperCase() + word.slice(1)
        : /^(and|or|of|for|the|a|an|to|in|on|with)$/i.test(word)
          ? word.toLowerCase()
          : word.charAt(0).toUpperCase() + word.slice(1),
    )
    .join(" ");
}

export function humanizeKey(key: string): string {
  const spaced = key
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return titleCaseWords(spaced || "Decision");
}

function pushText(source: string, from: number, to: number, out: TextSegment[]): void {
  const raw = source.slice(from, to);
  const leading = raw.length - raw.trimStart().length;
  const text = raw.trim();
  if (!text) return;
  const start = from + leading;
  out.push({ text, start, end: start + text.length });
}

export function splitSentences(source: string): TextSegment[] {
  const segments: TextSegment[] = [];
  const boundary = /[.!?]+(?=\s|$)|\n+/g;
  let start = 0;
  let match = boundary.exec(source);
  while (match) {
    const end = match.index + match[0].length;
    pushText(source, start, end, segments);
    start = end;
    match = boundary.exec(source);
  }
  if (start < source.length) pushText(source, start, source.length, segments);
  return segments;
}

const clauseBoundary =
  /;\s*|[ \t]+(?=(?:but|however|although)\s)|,[ \t]+(?=(?:and|but|while|however|although|yet)\s+(?:we|i|you|they|people|customers|clients?|will|can|should|must|need|want|use|add|include|launch|host|see|review|promote)\b)|[ \t]+and[ \t]+(?=(?:we|i|you|they|people|customers|clients?|will|would|can|should|must|need|want|use|add|include|send|provide|offer|launch|host|see|review|promote|order|book|have|make|create|get)\b)|,[ \t]+(?=(?:we|i|they|you)\b)/gi;

export function splitClauses(source: string): TextSegment[] {
  const clauses: TextSegment[] = [];
  for (const sentence of splitSentences(source)) {
    const pattern = new RegExp(clauseBoundary.source, "gi");
    let cursor = 0;
    let match = pattern.exec(sentence.text);
    while (match) {
      const end = match.index;
      if (end > cursor) {
        const raw = sentence.text.slice(cursor, end);
        const leading = raw.length - raw.trimStart().length;
        const text = raw.trim();
        if (text) {
          const start = sentence.start + cursor + leading;
          clauses.push({ text, start, end: start + text.length });
        }
      }
      cursor = match.index + match[0].length;
      match = pattern.exec(sentence.text);
    }
    if (cursor < sentence.text.length) {
      const raw = sentence.text.slice(cursor);
      const leading = raw.length - raw.trimStart().length;
      const text = raw.trim();
      if (text) {
        const start = sentence.start + cursor + leading;
        clauses.push({ text, start, end: start + text.length });
      }
    }
  }
  return clauses;
}

export function stripDiscourse(value: string): string {
  let text = value.trim();
  let changed = true;
  while (changed) {
    changed = false;
    const match = text.match(/^(?:actually|yes|no|well|okay|ok|hi|hello|hey|also|and|so)\b[,\s]+/i);
    if (match) {
      text = text.slice(match[0].length).trim();
      changed = true;
    }
  }
  return text;
}

export function stripTrailingPunctuation(value: string): string {
  return value.trim().replace(/[.!?;:,]+$/g, "").trim();
}

export function sentenceHasOpenStatement(value: string): boolean {
  return /\b(not sure|unsure|not decided|haven't decided|have not decided|still undecided|undecided|not finalised|not finalized|not settled|tbd|to be decided|to be confirmed|whether)\b/i.test(
    value,
  );
}

export function sentenceHasDeferral(value: string): boolean {
  return /\b(defer|deferred|deferring|postpone|postponed|hold off|push (?:it |this )?back|next phase|phase (?:two|2)|revisit|come back to|park it|shelve|wait until|later|not now|not yet|after (?:the )?launch)\b/i.test(
    value,
  );
}

export function hasNegation(value: string): boolean {
  return /\b(no|not|never|don't|don’t|do not|doesn't|does not|won't|will not|can't|cannot|isn't|is not|aren't|are not|without|exclude|excluded|remove|removed|out of scope)\b/i.test(
    value,
  );
}

export function hasHedge(value: string): boolean {
  return /\b(maybe|might|possibly|perhaps|probably|ideally|soon|asap|later|not sure|unsure|flexible|some|a few|roughly|around)\b/i.test(
    value,
  );
}

export function hasRefinement(value: string): boolean {
  return /\b(move|moves|moved|change|changed|instead|update|updated|push|now|refine|refined|confirm|confirmed)\b/i.test(
    value,
  );
}

export function matchDatePhrase(value: string): { phrase: string; normalised: string } | null {
  const dateMatch = value.match(exactDatePattern);
  if (!dateMatch?.[0]) return null;
  const dateText = dateMatch[0];
  const index = dateMatch.index ?? 0;
  const before = value.slice(0, index);
  const preposition = before.match(
    /\b(before|by|on|in|from|around|during|until|starting)\s+(?:the\s+)?$/i,
  );
  const phrase = `${preposition?.[0] ?? ""}${dateText}`.trim();
  const normalised = monthNames.some((month) => dateText.toLowerCase().includes(month))
    ? dateText
        .replace(/(\d{1,2})(?:st|nd|rd|th)/i, "$1")
        .split(/\s+/)
        .map((part) =>
          monthNames.includes(part.toLowerCase())
            ? part.charAt(0).toUpperCase() + part.slice(1).toLowerCase()
            : part,
        )
        .join(" ")
    : dateText;
  return { phrase, normalised };
}
