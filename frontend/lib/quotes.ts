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

export interface QuoteInterval {
  start: number;
  end: number;
  id: string;
  quote: string;
  active: boolean;
}

export interface VagueInterval {
  start: number;
  end: number;
  id: string;
  phrase: string;
  explanation: string;
}

export interface AnnotatedSegment {
  text: string;
  start: number;
  quotes: QuoteInterval[];
  vague: VagueInterval[];
}

export function buildQuoteIntervals(
  source: string,
  quotes: Array<{ id: string; quote: string }>,
  activeQuote: string | null,
): QuoteInterval[] {
  return quotes.flatMap((item) =>
    allOccurrences(source, item.quote).map((occurrence) => ({
      start: occurrence.start,
      end: occurrence.end,
      id: item.id,
      quote: item.quote,
      active: activeQuote !== null && activeQuote === item.quote,
    })),
  );
}

export function buildVagueIntervals(
  source: string,
  terms: Array<{ id: string; phrase: string; explanation: string }>,
): VagueInterval[] {
  return terms.flatMap((term) =>
    allOccurrences(source, term.phrase).map((occurrence) => ({
      start: occurrence.start,
      end: occurrence.end,
      id: term.id,
      phrase: term.phrase,
      explanation: term.explanation,
    })),
  );
}

export function annotate(
  source: string,
  quotes: QuoteInterval[],
  vague: VagueInterval[],
): AnnotatedSegment[] {
  const boundaries = new Set<number>([0, source.length]);
  for (const interval of [...quotes, ...vague]) {
    boundaries.add(Math.max(0, interval.start));
    boundaries.add(Math.min(source.length, interval.end));
  }
  const sorted = [...boundaries].sort((left, right) => left - right);
  const segments: AnnotatedSegment[] = [];
  for (let index = 0; index < sorted.length - 1; index += 1) {
    const start = sorted[index];
    const end = sorted[index + 1];
    if (start === undefined || end === undefined || end <= start) continue;
    const text = source.slice(start, end);
    segments.push({
      text,
      start,
      quotes: quotes.filter((interval) => interval.start <= start && interval.end >= end),
      vague: vague.filter((interval) => interval.start <= start && interval.end >= end),
    });
  }
  return segments;
}

export function hasHedge(value: string): boolean {
  return /\b(maybe|might|possibly|perhaps|probably|ideally|soon|asap|later|eventually|sometime|some|a few|roughly|around|about|not sure|unsure|flexible|nice|modern|simple|clean|professional|creative|friendly|better)\b|\?/i.test(
    value,
  );
}

export function hasNegation(value: string): boolean {
  return /\b(no|not|never|without|don't|don’t|do not|doesn't|does not|won't|will not|can't|cannot|isn't|is not|aren't|are not)\b/i.test(
    value,
  );
}
