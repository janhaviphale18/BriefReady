import type { DecisionKey, ForkCard, Proposal, Requirement, VagueTerm } from "../types.js";
import type { ReplyRequest } from "../schemas/index.js";
import { decisions, decisionByKey, optionalRelevance } from "./decisions.js";
import { templateForks } from "./forks.js";
import {
  hasHedge,
  hasNegation,
  locateQuote,
  normalizeQuote,
  splitSentences,
  slug,
} from "./text.js";
import { buildProposal } from "../validators/proposal.js";

const decisive: Record<DecisionKey, RegExp> = {
  booking: /\b(time slot|choose a (time|slot)|pick a (time|slot)|availability|calendar|enquiry form|request form|see available)\b/i,
  ordering: /\b(order online|online order|ordering|delivery|takeaway|take-away|pickup|checkout|basket|cart)\b/i,
  payment: /\b(pay online|online payment|payment integration|payment gateway|deposit|checkout|stripe|razorpay|upi|pay by card)\b/i,
  pages: /\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+pages?\b|\bhomepage\b|\bsitemap\b/i,
  launch: /\b\d{1,2}(st|nd|rd|th)?\s+(january|february|march|april|may|june|july|august|september|october|november|december)\b|\b(january|february|march|april|may|june|july|august|september|october|november|december)\s+\d{1,2}(st|nd|rd|th)?\b|\b\d{4}-\d{2}-\d{2}\b/i,
  finishLine: /\b(done when|finished when|complete when|acceptance checklist|sign off|sign-off|handover|ready when)\b/i,
  content: /\b(we|i)(?:'ll| will| can| shall| are going to)? (provide|supply|send|share|write|prepare)\b|\bcontent is ready\b|\bphotos are ready\b|\bmenu is ready\b/i,
  accounts: /\b(login|log in|sign in|sign up|account|register|profile)\b/i,
  notifications: /\b(send (an? )?(email|message|confirmation|reminder)|email confirmation|confirmation email|sms|whatsapp|notification)\b/i,
  cancellation: /\b(cancel|cancellation|reschedule|refund)\b/i,
  style: /\b(reference|like https?:|figma|brand guide|colour palette|color palette|logo and colours|logo and colors)\b/i,
  hosting: /\b(hosting|host (it|the site)|domain|server|vercel|netlify|godaddy|dns)\b/i,
  updates: /\b(update|updates|maintenance|edit the site|edit content|cms|wordpress)\b/i,
};

const providerPattern =
  /\b(we|i)(?:'ll| will| can| shall| are going to)? (provide|supply|send|share|write|prepare)\b/i;

const vaguePatterns: Array<{ phrase: RegExp; explanation: string; decisionKey?: DecisionKey }> = [
  { phrase: /\bsoon\b/i, explanation: "No date. “Soon” could mean next week or next quarter.", decisionKey: "launch" },
  { phrase: /\basap\b/i, explanation: "Urgency without a date. Ask for the exact launch day.", decisionKey: "launch" },
  { phrase: /\bmodern\b/i, explanation: "A look, not a decision. Ask for a reference site you both agree on.", decisionKey: "style" },
  { phrase: /\bsimple\b/i, explanation: "Could mean a clean layout or fewer pages. Ask which.", decisionKey: "style" },
  { phrase: /\bclean\b/i, explanation: "Visual taste with no concrete reference.", decisionKey: "style" },
  { phrase: /\bprofessional\b/i, explanation: "A standard, not a design direction. Ask what it should feel like.", decisionKey: "style" },
  { phrase: /\buser.friendly\b/i, explanation: "Hard to test without naming the user and the task.", decisionKey: "style" },
  { phrase: /\bcreative\b/i, explanation: "An open visual brief. Ask for two references you both like.", decisionKey: "style" },
  { phrase: /\bflexible\b/i, explanation: "Open to interpretation. Name which parts can move.", decisionKey: "finishLine" },
  { phrase: /\bmaybe\b/i, explanation: "Undecided. This cannot be counted as agreed." },
  { phrase: /\bmight\b/i, explanation: "Undecided. Ask the client to choose one outcome." },
  { phrase: /\blater\b/i, explanation: "A deferred decision. Say whether it is in this scope or not." },
  { phrase: /\ba few\b/i, explanation: "A quantity without a number. Ask for the exact count." },
  { phrase: /\bquick(ly)?\b/i, explanation: "A pace, not a date. Agree a real deadline.", decisionKey: "launch" },
];

function pickSentence(text: string, key: DecisionKey): string | null {
  const decision = decisionByKey.get(key);
  if (!decision) return null;
  const sentences = splitSentences(text);
  let best: { sentence: string; score: number } | null = null;
  for (const sentence of sentences) {
    if (!decision.trigger.test(sentence)) continue;
    const score =
      (decisive[key].test(sentence) ? 6 : 0) +
      (hasNegation(sentence) ? 3 : 0) +
      (hasHedge(sentence) ? 2 : 0);
    if (!best || score > best.score) {
      best = { sentence, score };
    }
  }
  return best?.sentence ?? null;
}

function statusFor(key: DecisionKey, quote: string, stripRejection: boolean): Requirement["status"] {
  const normalized = stripRejection ? quote.replace(/^\s*no\s*[,;:]\s*/i, "") : quote;
  if (hasHedge(normalized)) return "Unclear";
  if (hasNegation(normalized)) return "Excluded";
  if (decisive[key].test(normalized)) return "Confirmed";
  return "Unclear";
}

function hedgeWord(quote: string): string | null {
  const match = quote.match(
    /\b(soon|asap|later|maybe|might|possibly|perhaps|probably|ideally|some|a few|roughly|around|not sure|flexible|modern|simple|clean|professional|creative|nice)\b/i,
  );
  return match?.[0] ?? null;
}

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
  const iso = quote.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  if (iso?.[1]) return `Launch by ${iso[1]}`;
  return "A launch date";
}

function pageValue(quote: string): string {
  const match = quote.match(
    /\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+pages?\b/i,
  );
  if (!match?.[1]) return "A set of pages";
  return `${titleCaseWord(match[1])} pages`;
}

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
  if (status === "Unclear") return decision.unclearValue;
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
      return /\b(reference|like https?:|figma|brand guide)\b/i.test(quote) ? "Reference-led design" : `A ${quote.replace(/[.!?]+$/, "").toLowerCase()} look`;
    case "hosting":
      return "Hosting and domain handled";
    case "updates":
      return "Updates after launch included";
    default:
      return decision.fallbackValue;
  }
}

function reasonFor(key: DecisionKey, status: Requirement["status"], quote: string): string {
  if (status === "Confirmed") return "A clear statement supports this.";
  if (status === "Excluded") return "The client explicitly rules this out.";
  if (status === "Missing") return "Not mentioned in the request.";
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
): Requirement {
  const decision = decisionByKey.get(key);
  return {
    id: key,
    decisionKey: key,
    title: decision?.title ?? key,
    value: valueForDecision(key, quote, status),
    status,
    quote: normalizeQuote(quote),
    source,
    reason: reasonFor(key, status, quote),
  };
}

function relevantKeys(text: string): DecisionKey[] {
  return decisions
    .filter((decision) => !decision.optional || optionalRelevance(text, decision.key))
    .map((decision) => decision.key);
}

export function analyseRules(text: string): {
  requirements: Requirement[];
  vagueTerms: VagueTerm[];
  forks: ForkCard[];
} {
  const keys = relevantKeys(text);
  const requirements = keys.map((key) => {
    const sentence = pickSentence(text, key);
    if (!sentence) return requirementFrom(key, "", "Missing", "request");
    const status = statusFor(key, sentence, false);
    return requirementFrom(key, sentence, status, "request");
  });
  const openKeys = requirements
    .filter((requirement) => requirement.status === "Unclear" || requirement.status === "Missing")
    .map((requirement) => requirement.decisionKey);
  return {
    requirements,
    vagueTerms: detectVagueTerms(text),
    forks: templateForks(openKeys),
  };
}

export function detectVagueTerms(text: string): VagueTerm[] {
  const terms: VagueTerm[] = [];
  for (const pattern of vaguePatterns) {
    const match = text.match(pattern.phrase);
    if (!match?.[0]) continue;
    const key = pattern.phrase.source.replace(/\\b/g, "");
    if (terms.some((term) => term.phrase.toLowerCase() === match[0].toLowerCase())) continue;
    terms.push({
      id: `vague-${slug(key)}-${terms.length}`,
      phrase: match[0],
      explanation: pattern.explanation,
      ...(pattern.decisionKey ? { decisionKey: pattern.decisionKey } : {}),
    });
    if (terms.length >= 8) break;
  }
  return terms;
}

export function readReplyRules(reply: string, current: ReplyRequest["requirements"]): Proposal[] {
  const context = new Map(current.map((requirement) => [requirement.decisionKey, requirement]));
  const proposals: Proposal[] = [];
  const rejectedPrior = /^\s*no\b/i.test(reply);
  const createdKeys = new Set<DecisionKey>();
  for (const decision of decisions) {
    if (decision.optional && !optionalRelevance(reply, decision.key)) continue;
    const sentence = pickSentence(reply, decision.key);
    if (!sentence || createdKeys.has(decision.key)) continue;
    const located = locateQuote(reply, sentence);
    if (!located) continue;
    const status = statusFor(decision.key, sentence, true);
    const before = context.get(decision.key);
    const beforeStatus = before?.status ?? "Missing";
    const beforeValue = before?.status === "Missing" || !before ? "Not decided" : before.value;
    const afterValue = valueForDecision(decision.key, sentence, status);
    const proposal = buildProposal({
      decisionKey: decision.key,
      title: decision.title,
      before: { status: beforeStatus, value: beforeValue },
      afterStatus: status,
      afterValue,
      quote: located.text,
      reason:
        status === "Confirmed"
          ? "The client's reply states this directly."
          : status === "Excluded"
            ? "The reply explicitly rules this out."
            : "The reply is hedged or incomplete.",
      rejectedPrior,
      source: "rules",
    });
    const followUp =
      status === "Unclear"
        ? before?.status === "Confirmed"
          ? null
          : decision.question
        : null;
    proposals.push({ ...proposal, followUp });
    createdKeys.add(decision.key);
  }
  return proposals;
}

export function analysisNotice(sample: boolean, aiConfigured: boolean): string {
  if (sample) {
    return "Sample request. Rule-based result only, not an AI call on your text. Configure an AI provider to analyse any request.";
  }
  if (!aiConfigured) {
    return "Offline rules mode. No AI provider is configured, so this is rule-based, not AI.";
  }
  return "";
}

export function replyNotice(proposals: Proposal[]): string {
  if (proposals.length > 0) return "";
  return "No decision found. A bare yes changes nothing, so ask the client to state the outcome in a full sentence.";
}


