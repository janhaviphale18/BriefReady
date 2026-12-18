import type { Claim, ClaimStatus } from "../types.js"; import type { ReplyPatchDraft } from "../schemas/index.js";
import { locateQuote, splitSentences } from "./text.js";
import { guardedStatus, safeTitle } from "../validators/claims.js";

const categoryRules: Array<{ category: string; title: string; pattern: RegExp }> = [
  { category: "launch", title: "Launch date", pattern: /\b(launch|go live|deadline|live by|live before)\b/i },
  { category: "hosting", title: "Hosting and domain", pattern: /\b(host|hosting|domain|server|dns)\b/i },
  { category: "booking", title: "Booking flow", pattern: /\b(book|booking|reserve|reservation|appointment|time slot|timetable|schedule)\b/i },
  { category: "ordering", title: "Ordering flow", pattern: /\b(order|ordering|checkout|basket|cart|delivery|collection|pickup)\b/i },
  { category: "shop", title: "Online shop", pattern: /\b(shop|store|ecommerce|e-commerce|products?)\b/i },
  { category: "payment", title: "Online payment", pattern: /\b(pay|payment|deposit|stripe|razorpay|upi|card|refund)\b/i },
  { category: "pages", title: "Pages", pattern: /\b(pages?|homepage|home page|about page|gallery|sitemap)\b/i },
  { category: "content", title: "Content supplier", pattern: /\b(content|copy|photos?|images?|menu|logo|descriptions?)\b/i },
  { category: "style", title: "Visual style", pattern: /\b(style|design|look|modern|clean|minimal|creative|brand)\b/i },
  { category: "accounts", title: "User accounts", pattern: /\b(login|log in|sign in|sign up|account|register|profile|members?)\b/i },
  { category: "notifications", title: "Notifications", pattern: /\b(email|sms|whatsapp|notification|reminder|confirmation message)\b/i },
  { category: "cancellation", title: "Cancellation", pattern: /\b(cancel|cancellation|reschedule)\b/i },
  { category: "updates", title: "Updates after launch", pattern: /\b(update|updates|maintenance|edit the site|cms|wordpress)\b/i },
  { category: "finish_line", title: "Finish line", pattern: /\b(done when|finished when|complete when|acceptance|sign off|handover|ready when)\b/i },
];

const filler = /\b(we need|we want|i want|i need|we run|we also want|we will|i will|please|our new|a new website|a website|website for|for our|for my)\b/gi;
const uncertainty = /\b(not sure|unsure|maybe|might|possibly|perhaps|yet|soon|asap|later|eventually|flexible|ideally)\b/i;
const negation = /\b(do not need|don't need|no need|not interested|never|without|exclude|excluded|remove|no longer|cannot|can't|won't)\b/i;
const deferred = /\b(later phase|phase two|phase 2|next year|after launch|postpone|deferred)\b/i;
const fillerOnly = /^(we need|i want|i need|we run|hello|hi|thanks|thank you|yes|yeah|ok|okay|sure|sounds good|great|no)\b/i;

function categoryFor(sentence: string): { category: string; title: string } {
  for (const rule of categoryRules) {
    if (rule.pattern.test(sentence)) return { category: rule.category, title: rule.title };
  }
  const words = sentence
    .replace(filler, " ")
    .replace(/[^a-zA-Z0-9\s]/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 4)
    .join(" ")
    .toLowerCase();
  return { category: words ? words.replace(/\s+/g, "-") : "other", title: safeTitle(words, "other") };
}

function normalisedFor(sentence: string): string | undefined {
  const match = sentence.match(
    /\b(\d{1,2}(?:st|nd|rd|th)?\s+)?(january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|oct|nov|dec)\b/i,
  );
  if (!match) return undefined;
  const day = match[1]?.trim();
  const monthRaw = match[2] ?? "march";
  const month = monthRaw.charAt(0).toUpperCase() + monthRaw.slice(1).toLowerCase();
  return day ? `${day} ${month}` : month;
}

export function analyseRules(text: string): { claims: Claim[]; notice: string } {
  const claims: Claim[] = [];
  const seen = new Set<string>();
  for (const sentence of splitSentences(text)) {
    if (sentence.length < 8 || fillerOnly.test(sentence)) continue;
    const lower = sentence.toLowerCase();
    if (/^(we|i) (need|want|run|have)\b.*\b(website|site)\b/.test(lower) && !/\b(pages?|launch|shop|booking|order|host|domain|payment)\b/.test(lower)) {
      continue;
    }
    const { category, title } = categoryFor(sentence);
    const quote = sentence.trim();
    const located = locateQuote(text, quote);
    if (!located) continue;
    let status: ClaimStatus = "stated";
    if (uncertainty.test(sentence)) status = "open";
    if (negation.test(sentence)) status = "excluded";
    if (deferred.test(sentence)) status = "deferred";
    const value = sentence
      .replace(filler, " ")
      .replace(/^(also|and|but|so)\b/i, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 300);
    const guarded = guardedStatus(
      { category, title, quote, status, scope: status === "deferred" ? "later" : "unspecified", value, reason: "" },
      sentence,
    );
    status = guarded.status;
    const scope = guarded.scope;
    const id = `claim_rules_${category}_${located.start}`;
    if (seen.has(id)) continue;
    seen.add(id);
    claims.push({
      id,
      category,
      title,
      quote: located.text,
      start: located.start,
      end: located.end,
      status,
      scope,
      value: value || sentence,
      ...(normalisedFor(sentence) ? { normalised: normalisedFor(sentence) } : {}),
      reason: "Offline rules fallback: sentence-level keyword extraction, not AI.",
      source: "request",
    });
  }
  return {
    claims,
    notice: "Offline rules mode. Generic sentence-level fallback only; quotes are exact but interpretation is limited.",
  };
}

function replyCategory(sentence: string): { category: string; title: string } | null {
  for (const rule of categoryRules) {
    if (rule.pattern.test(sentence)) return { category: rule.category, title: rule.title };
  }
  return null;
}

export function replyDraftsRules(
  reply: string,
  nodes: Array<{ id: string; category?: string | null; title: string; status: string; detail: string }>,
): ReplyPatchDraft[] {
  const patches: ReplyPatchDraft[] = [];
  for (const sentence of splitSentences(reply)) {
    if (sentence.length < 3 || /^(yes|yeah|ok|okay|sure|thanks|thank you|no)\b[.!]?$/i.test(sentence.trim())) continue;
    const hit = replyCategory(sentence);
    if (!hit) continue;
    const existing = nodes.find(
      (node) =>
        (node.category ?? "").toLowerCase() === hit.category ||
        node.title.toLowerCase() === hit.title.toLowerCase(),
    );
    let status: ClaimStatus = "stated";
    if (uncertainty.test(sentence)) status = "open";
    if (negation.test(sentence)) status = "excluded";
    if (deferred.test(sentence)) status = "deferred";
    if (status === "excluded" && uncertainty.test(sentence)) status = "open";
    const value = sentence
      .replace(filler, " ")
      .replace(/^(also|and|but|so|actually)\b/i, " ")
      .replace(/\s+/g, " ")
      .trim();
    patches.push({
      target: existing ? existing.id : "new",
      category: hit.category,
      title: existing?.title ?? hit.title,
      value: value || sentence,
      quote: sentence.trim(),
      status,
      scope: status === "deferred" ? "later" : "unspecified",
      reason: "Offline rules fallback reply read.",
    });
  }
  return patches.slice(0, 20);
}
