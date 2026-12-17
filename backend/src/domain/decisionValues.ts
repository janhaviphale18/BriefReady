import type { DecisionKey, Requirement, ScopeFact } from "../types.js";
import { decisions, decisionByKey, optionalRelevance } from "./decisions.js";
import { normalizeQuote } from "./text.js";

function titleCaseWord(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();
}

function monthName(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();
}

function launchValue(quote: string): string {
  const dayFirst = quote.match(
    /\b(\d{1,2}(?:st|nd|rd|th)?)\s+(january|february|march|april|may|june|july|august|september|october|november|december)\b/i,
  );
  if (dayFirst?.[1] && dayFirst[2]) return `Launch by ${dayFirst[1]} ${monthName(dayFirst[2])}`;
  const monthFirst = quote.match(
    /\b(january|february|march|april|may|june|july|august|september|october|november|december)\s+(\d{1,2}(?:st|nd|rd|th)?)\b/i,
  );
  if (monthFirst?.[1] && monthFirst[2]) return `Launch by ${monthFirst[2]} ${monthName(monthFirst[1])}`;
  const monthOnly = quote.match(
    /\b(january|february|march|april|may|june|july|august|september|october|november|december)\b/i,
  );
  if (monthOnly?.[1]) return `Launch in ${monthName(monthOnly[1])}`;
  const iso = quote.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  if (iso?.[1]) return `Launch by ${iso[1]}`;
  return "A launch date";
}

function pageValue(quote: string): string {
  const match = quote.match(/\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+pages?\b/i);
  if (!match?.[1]) return "A set of pages";
  return `${titleCaseWord(match[1])} pages`;
}

const providerPattern =
  /\b(we|i)(?:'ll| will| can| shall| are going to)? (provide|supply|send|share|write|prepare)\b/i;

function contentValue(quote: string): string {
  const asset = quote.match(/\b(menu|photos?|images?|copy|text|logo|content)\b/i)?.[1]?.toLowerCase();
  if (providerPattern.test(quote) || /\bclient (provides|supplies)\b/i.test(quote)) {
    if (asset === "menu") return "Client supplies the menu";
    if (asset === "photos" || asset === "images") return "Client supplies the photos";
    return "Client supplies the content";
  }
  if (/\bwe (write|prepare) (the )?content\b/i.test(quote)) return "Freelancer writes the content";
  return "Website content";
}

export function valueForDecision(key: DecisionKey, quote: string, status: Requirement["status"]): string {
  const decision = decisionByKey.get(key);
  if (!decision) return "Not decided";
  if (status === "Missing") return "Not decided";
  if (status === "Unclear" || status === "Deferred") return decision.unclearValue;
  if (status === "Excluded") {
    switch (key) {
      case "booking":
        return "No online booking";
      case "ordering":
        return "No online ordering";
      case "payment":
        return "No online payment";
      case "accounts":
        return "No customer accounts";
      case "notifications":
        return "No automatic notifications";
      case "cancellation":
        return "No customer cancellation";
      case "updates":
        return "No update service";
      case "hosting":
        return "Hosting not required";
      default:
        return `No ${decision.title.toLowerCase()}`;
    }
  }
  switch (key) {
    case "booking":
      if (/\b(time slot|availability|live slot|choose a slot|pick a slot)\b/i.test(quote)) {
        return "Customers choose a live time slot";
      }
      if (/\b(enquiry|enquire|request)\b/i.test(quote)) return "Customers send an enquiry";
      return "A booking flow";
    case "ordering":
      return "Online ordering";
    case "payment":
      return "Online payment";
    case "pages":
      return pageValue(quote);
    case "launch":
      return launchValue(quote);
    case "finishLine":
      return "An agreed acceptance checklist";
    case "content":
      return contentValue(quote);
    case "accounts":
      return "Customer accounts";
    case "notifications":
      return "Automatic email notifications";
    case "cancellation":
      return "Customers can cancel or reschedule";
    case "style":
      return /\b(reference|like https?:|figma|brand guide)\b/i.test(quote) ? "Reference-led design" : "A visual direction";
    case "hosting":
      return "Hosting and domain handled";
    case "updates":
      return "Updates after launch included";
    default:
      return decision.fallbackValue;
  }
}

function hedgeWord(quote: string): string | null {
  const match = quote.match(
    /\b(soon|asap|later|maybe|might|possibly|perhaps|probably|ideally|some|a few|roughly|around|not sure|flexible|modern|simple|clean|professional|creative|nice)\b/i,
  );
  return match?.[0] ?? null;
}

function reasonFor(key: DecisionKey, status: Requirement["status"], quote: string): string {
  if (status === "Confirmed") return "A clear statement supports this.";
  if (status === "Excluded") return "The client explicitly rules this out.";
  if (status === "Missing") return "Not mentioned in the request.";
  if (status === "Deferred") return "The client deferred this decision.";
  const hedge = hedgeWord(quote);
  if (hedge) return `“${hedge}” leaves the outcome open.`;
  if (key === "booking") return "The request mentions booking but not whether it is an enquiry or a live slot.";
  return "The request mentions this but does not state the outcome.";
}

function requirementFrom(
  key: DecisionKey,
  quote: string,
  status: Requirement["status"],
  source: Requirement["source"],
  value?: string,
): Requirement {
  const decision = decisionByKey.get(key);
  return {
    id: key,
    decisionKey: key,
    title: decision?.title ?? key,
    value: value?.trim() || valueForDecision(key, quote, status),
    status,
    quote: normalizeQuote(quote),
    source,
    reason: reasonFor(key, status, quote),
  };
}

const statusRank: Record<Requirement["status"], number> = {
  Confirmed: 4,
  Deferred: 3,
  Unclear: 2,
  Excluded: 1,
  Missing: 0,
};

export function requirementsFromFacts(facts: ScopeFact[], text: string): Requirement[] {
  const requirements: Requirement[] = [];
  for (const decision of decisions) {
    if (decision.optional && !optionalRelevance(text, decision.key)) continue;
    const group = facts.filter((fact) => fact.decisionKey === decision.key);
    const usable = group.filter((fact) => fact.status !== "Missing");
    if (usable.length === 0) {
      requirements.push(requirementFrom(decision.key, "", "Missing", "request"));
      continue;
    }
    const chosen = [...usable].sort((left, right) => statusRank[right.status] - statusRank[left.status])[0];
    if (!chosen) {
      requirements.push(requirementFrom(decision.key, "", "Missing", "request"));
      continue;
    }
    requirements.push(requirementFrom(decision.key, chosen.quote, chosen.status, "request", chosen.value));
  }
  return requirements;
}
