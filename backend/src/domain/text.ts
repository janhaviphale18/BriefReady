export interface LocatedQuote {
  start: number;
  end: number;
  text: string;
}

export function collapseWhitespace(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

export function locateQuote(source: string, quote: string): LocatedQuote | null {
  const trimmed = quote.trim();
  if (!trimmed) return null;
  const direct = source.indexOf(trimmed);
  if (direct >= 0) {
    return { start: direct, end: direct + trimmed.length, text: trimmed };
  }
  const collapsedQuote = collapseWhitespace(trimmed);
  if (!collapsedQuote) return null;
  const tokens: Array<{ start: number; end: number }> = [];
  const tokenPattern = /\S+/g;
  let match = tokenPattern.exec(source);
  while (match) {
    tokens.push({ start: match.index, end: match.index + match[0].length });
    match = tokenPattern.exec(source);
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
  const collapsedIndex = collapsedSource.indexOf(collapsedQuote);
  if (collapsedIndex < 0) return null;
  const firstTokenIndex = tokenByCharacter[collapsedIndex];
  const lastTokenIndex = tokenByCharacter[collapsedIndex + collapsedQuote.length - 1];
  if (firstTokenIndex === undefined || lastTokenIndex === undefined) return null;
  const startToken = tokens[firstTokenIndex];
  const endToken = tokens[lastTokenIndex];
  if (!startToken || !endToken) return null;
  const text = source.slice(startToken.start, endToken.end).trim();
  if (!text) return null;
  return { start: startToken.start, end: endToken.end, text };
}

export function quoteExists(source: string, quote: string): boolean {
  return locateQuote(source, quote) !== null;
}

export function splitSentences(source: string): string[] {
  const matches = source.match(/[^.!?\n]+[.!?]*/g) ?? [];
  return matches.map((sentence) => sentence.trim()).filter((sentence) => sentence.length > 0);
}

export function sentenceWith(source: string, pattern: RegExp): string | null {
  const sentences = splitSentences(source);
  return sentences.find((sentence) => pattern.test(sentence)) ?? null;
}

export function hasNegation(value: string): boolean {
  return /\b(no|not|never|without|don't|don’t|do not|doesn't|does not|won't|will not|can't|cannot|isn't|is not|aren't|are not)\b/i.test(
    value,
  );
}

export function hasHedge(value: string): boolean {
  return /\b(maybe|might|possibly|perhaps|probably|ideally|soon|asap|later|eventually|sometime|some|a few|roughly|around|not sure|unsure|flexible|nice|modern|simple|clean|professional|creative|friendly|better)\b|\?/i.test(
    value,
  );
}

export function hasSoftHedge(value: string): boolean {
  return hasHedge(value.replace(/\babout\b/gi, " "));
}

export function normalizeValue(value: string, fallback: string): string {
  const trimmed = collapseWhitespace(value);
  if (!trimmed) return fallback;
  return trimmed.slice(0, 180);
}

export function normalizeQuote(value: string): string {
  return value.trim().slice(0, 600);
}

export function slug(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}
