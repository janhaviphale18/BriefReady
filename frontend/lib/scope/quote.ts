import type { Evidence } from "./model";

export interface LocatedQuote {
  start: number;
  end: number;
  text: string;
}

function collapse(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

export function locateQuote(source: string, quote: string): LocatedQuote | null {
  const trimmed = quote.trim();
  if (!trimmed) return null;
  const direct = source.indexOf(trimmed);
  if (direct >= 0) return { start: direct, end: direct + trimmed.length, text: trimmed };
  const collapsedQuote = collapse(trimmed);
  if (!collapsedQuote) return null;
  const tokens: Array<{ start: number; end: number }> = [];
  const pattern = /\S+/g;
  let match = pattern.exec(source);
  while (match) {
    tokens.push({ start: match.index, end: match.index + match[0].length });
    match = pattern.exec(source);
  }
  const tokenByCharacter: number[] = [];
  let collapsedSource = "";
  tokens.forEach((token, index) => {
    if (index > 0) {
      collapsedSource += " ";
      tokenByCharacter.push(index - 1);
    }
    const tokenText = source.slice(token.start, token.end);
    for (let offset = 0; offset < tokenText.length; offset += 1) {
      collapsedSource += tokenText[offset];
      tokenByCharacter.push(index);
    }
  });
  const found = collapsedSource.indexOf(collapsedQuote);
  if (found < 0) return null;
  const firstTokenIndex = tokenByCharacter[found];
  const lastTokenIndex = tokenByCharacter[found + collapsedQuote.length - 1];
  if (firstTokenIndex === undefined || lastTokenIndex === undefined) return null;
  const startToken = tokens[firstTokenIndex];
  const endToken = tokens[lastTokenIndex];
  if (!startToken || !endToken) return null;
  const text = source.slice(startToken.start, endToken.end).trim();
  return text ? { start: startToken.start, end: endToken.end, text } : null;
}

export function quoteExists(source: string, quote: string): boolean {
  return locateQuote(source, quote) !== null;
}

export function allOccurrences(source: string, quote: string): LocatedQuote[] {
  if (!quote.trim()) return [];
  const occurrences: LocatedQuote[] = [];
  const pattern = new RegExp(quote.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "g");
  let match = pattern.exec(source);
  while (match) {
    occurrences.push({ start: match.index, end: match.index + match[0].length, text: match[0] });
    pattern.lastIndex = match.index + Math.max(1, match[0].length);
    match = pattern.exec(source);
  }
  if (occurrences.length > 0) return occurrences;
  const located = locateQuote(source, quote);
  return located ? [located] : [];
}

export function verifiedEvidence(messageId: string, source: string, quote: string): Evidence | null {
  const located = locateQuote(source, quote);
  if (!located) return null;
  return {
    messageId,
    quote: located.text,
    start: located.start,
    end: located.end,
    status: "verified",
  };
}

export function unverifiedEvidence(messageId: string, quote: string): Evidence | null {
  const trimmed = quote.trim();
  if (!trimmed) return null;
  return {
    messageId,
    quote: trimmed,
    start: 0,
    end: 0,
    status: "unverified",
  };
}
