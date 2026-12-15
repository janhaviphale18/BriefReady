import type { ScopeFact, Status } from "../types.js";
import { datePattern, factByKey, factDefinitions, pagesValue } from "./factCatalog.js";
import { hasHedge, hasNegation, normalizeQuote, slug } from "./text.js";

export interface FactSegment {
  text: string;
  start: number;
  end: number;
}

const hedgeWord =
  /\b(soon|asap|later|maybe|might|possibly|perhaps|probably|ideally|some|a few|roughly|around|not sure|unsure|flexible|nice|modern|simple|clean|professional|creative|friendly|better)\b/i;

function splitAnd(source: string, base: number, raw: string, out: FactSegment[]): void {
  const pattern = /\s+and\s+/gi;
  let cursor = 0;
  let match = pattern.exec(raw);
  while (match) {
    pushSegment(source, base + cursor, raw.slice(cursor, match.index), out);
    cursor = match.index + match[0].length;
    match = pattern.exec(raw);
  }
  pushSegment(source, base + cursor, raw.slice(cursor), out);
}

function pushSegment(source: string, base: number, raw: string, out: FactSegment[]): void {
  const leading = raw.length - raw.trimStart().length;
  const text = raw.trim();
  if (!text) return;
  const start = base + leading;
  out.push({ text: source.slice(start, start + text.length), start, end: start + text.length });
}

export function factSegments(source: string): FactSegment[] {
  const segments: FactSegment[] = [];
  const pattern = /[^.!?\n;,]+[.!?]?/g;
  let match = pattern.exec(source);
  while (match) {
    splitAnd(source, match.index, match[0], segments);
    match = pattern.exec(source);
  }
  return segments;
}

function statusFor(decisive: RegExp, quote: string): Status {
  if (!quote.trim()) return "Missing";
  if (hasNegation(quote)) return "Excluded";
  if (hasHedge(quote)) return "Unclear";
  if (decisive.test(quote)) return "Confirmed";
  return "Unclear";
}

function reasonFor(status: Status, quote: string): string {
  if (status === "Missing") return "Not mentioned in the request.";
  if (status === "Excluded") return "The client explicitly rules this out.";
  if (status === "Confirmed") return "A clear statement supports this.";
  const hedge = quote.match(hedgeWord)?.[0];
  if (hedge) return `"${hedge}" leaves the outcome open.`;
  return "The request mentions this but does not state the outcome.";
}

function bestSegment(definition: RegExp, decisive: RegExp, segments: FactSegment[]): FactSegment | null {
  let best: { segment: FactSegment; score: number } | null = null;
  for (const segment of segments) {
    if (!definition.test(segment.text)) continue;
    const score =
      (decisive.test(segment.text) ? 4 : 0) +
      (hasNegation(segment.text) ? 2 : 0) +
      (hasHedge(segment.text) ? 1 : 0);
    if (!best || score > best.score) best = { segment, score };
  }
  return best?.segment ?? null;
}

function dateKind(quote: string): "launch" | "reviewDate" | "promotionDate" {
  if (/\b(review|feedback|check in|check-in|catch up|sign off)\b/i.test(quote)) return "reviewDate";
  if (/\b(promot|marketing|campaign|advertis|announcement)\b/i.test(quote)) return "promotionDate";
  return "launch";
}

function makeFact(
  key: string,
  segment: FactSegment,
  status: Status,
  value: string,
  reason: string,
  index: number,
): ScopeFact {
  const definition = factByKey.get(key);
  return {
    id: `fact-${slug(key)}-${index}`,
    key,
    decisionKey: definition?.decisionKey ?? key,
    title: definition?.title ?? key,
    value,
    status,
    quote: normalizeQuote(segment.text),
    start: segment.start,
    end: segment.end,
    reason,
    source: "request",
  };
}

export function extractFacts(text: string, options: { defaults?: boolean } = {}): ScopeFact[] {
  const defaults = options.defaults ?? true;
  const segments = factSegments(text);
  const facts: ScopeFact[] = [];
  const byKey = new Map<string, ScopeFact>();

  for (const definition of factDefinitions) {
    const segment = bestSegment(definition.trigger, definition.decisive, segments);
    if (!segment) continue;
    const status = statusFor(definition.decisive, segment.text);
    const matching = segments.filter((candidate) => definition.trigger.test(candidate.text));
    const merged = [segment.text, ...matching.filter((item) => item !== segment).map((item) => item.text)].join(" ");
    const value = definition.key === "pages" ? pagesValue(merged) : definition.value(segment.text);
    const fact = makeFact(definition.key, segment, status, value, reasonFor(status, segment.text), facts.length);
    facts.push(fact);
    byKey.set(definition.key, fact);
  }

  for (const segment of segments) {
    if (!datePattern.test(segment.text)) continue;
    const key = dateKind(segment.text);
    const definition = factByKey.get(key);
    if (!definition) continue;
    const value = definition.value(segment.text);
    const existing = byKey.get(key);
    if (existing) {
      if (key === "launch" && existing.status === "Unclear" && existing.value !== value) {
        existing.status = "Confirmed";
        existing.value = value;
        existing.quote = normalizeQuote(segment.text);
        existing.start = segment.start;
        existing.end = segment.end;
        existing.reason = reasonFor("Confirmed", segment.text);
        continue;
      }
      if (existing.value === value) continue;
    }
    const alternativeKey = existing ? `${key}Alternative` : key;
    if (byKey.has(alternativeKey)) continue;
    const fact = makeFact(
      alternativeKey,
      segment,
      "Unclear",
      value,
      existing
        ? "A second date appears in the request. Confirm which one applies."
        : reasonFor("Unclear", segment.text),
      facts.length,
    );
    facts.push(fact);
    byKey.set(alternativeKey, fact);
  }

  const offline = byKey.get("paymentMethod");
  const online = byKey.get("onlinePayment");
  if (offline && offline.status === "Confirmed" && (!online || !/\b(online|card|gateway|stripe|razorpay|upi)\b/i.test(online.quote))) {
    const fact = makeFact(
      "onlinePayment",
      { text: offline.quote, start: offline.start, end: offline.end },
      "Excluded",
      "No online payment",
      "Payment is taken offline, so nothing is charged online.",
      facts.length,
    );
    if (online) {
      const index = facts.indexOf(online);
      if (index >= 0) facts[index] = fact;
    } else {
      facts.push(fact);
    }
    byKey.set("onlinePayment", fact);
  }

  if (defaults) {
    for (const definition of factDefinitions) {
      if (!definition.core || byKey.has(definition.key)) continue;
      const fact: ScopeFact = {
        id: `fact-${slug(definition.key)}-${facts.length}`,
        key: definition.key,
        decisionKey: definition.decisionKey,
        title: definition.title,
        value: "Not decided",
        status: "Missing",
        quote: "",
        start: 0,
        end: 0,
        reason: "Not mentioned in the request.",
        source: "request",
      };
      facts.push(fact);
      byKey.set(definition.key, fact);
    }
  }

  return facts;
}
