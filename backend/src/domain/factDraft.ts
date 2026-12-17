import type { Status } from "../types.js";
import { factByKey } from "./factCatalog.js";
import { humanizeKey, type TextSegment } from "./factText.js";

export interface DraftFact {
  key: string;
  decisionKey?: string;
  title?: string;
  value: string;
  status: Status;
  quote: TextSegment;
  reason: string;
  normalised?: string;
  refinement?: boolean;
}

export function titleFor(key: string): string {
  return factByKey.get(key)?.title ?? humanizeKey(key);
}

export function decisionKeyFor(key: string): string {
  return factByKey.get(key)?.decisionKey ?? key;
}

export function makeDraft(
  key: string,
  status: Status,
  value: string,
  quote: TextSegment,
  reason: string,
  extra: Partial<Pick<DraftFact, "normalised" | "refinement" | "title" | "decisionKey">> = {},
): DraftFact {
  return { key, status, value, quote, reason, ...extra };
}

export function keyForItem(item: string): string | null {
  const lower = item.toLowerCase();
  if (/\b(purchase|buy|buying|new purchase|transfer)\b/.test(lower) && /\b(domain|ownership)\b/.test(lower)) {
    return "domainPurchase";
  }
  if (/\b(privacy|gdpr|cookie|legal|terms)\b/.test(lower)) return "privacy";
  if (/\b(maintenance|maintain|support plan|care plan|ongoing support)\b/.test(lower)) return "maintenance";
  if (/\b(hosting|host|server)\b/.test(lower) && !/\bdomain\b/.test(lower)) return "hosting";
  if (/\b(written content|final written|written copy|page text|wording|written)\b/.test(lower)) {
    return "writtenContent";
  }
  if (/\b(class descriptions?|class info|class details)\b/.test(lower)) return "classDescriptions";
  if (/\b(workshop timetable|class timetable|class schedule|timetable|schedule)\b/.test(lower)) {
    return "classSchedule";
  }
  if (/\b(classes and workshops|classes|workshops|class offerings)\b/.test(lower)) return "classOfferings";
  if (/\b(cms|wordpress|dashboard|admin platform)\b/.test(lower)) return "adminPlatform";
  if (/\b(online shop|shop|store|e-?commerce|checkout|basket|cart)\b/.test(lower)) return "shop";
  if (/\b(placeholder|lorem|stock photos?|dummy content|temporary content)\b/.test(lower)) {
    return "placeholders";
  }
  if (/\bdeposit\b/.test(lower)) return "onlineDeposit";
  if (/\b(online payment|payment integration|payment gateway|payments?|pay online|stripe|razorpay|upi|card)\b/.test(lower)) {
    return "onlinePayment";
  }
  if (/\b(cancel|cancellation|reschedule|refund)\b/.test(lower)) return "cancellation";
  if (/\b(booking|book|reserve|reservation|appointment|time slots?|slots?)\b/.test(lower)) return "booking";
  if (/\b(ordering|order online|online order|takeaway|delivery|pickup|collection)\b/.test(lower)) {
    return "ordering";
  }
  if (/\b(pages?|homepage|sitemap)\b/.test(lower)) return "pages";
  if (/\b(launch|go live|deadline|live date)\b/.test(lower)) return "launch";
  if (/\b(style|design|look|visual|brand)\b/.test(lower)) return "style";
  if (/\b(updates?|update service|edits? after launch)\b/.test(lower)) return "updates";
  if (/\b(notifications?|emails?|sms|reminders?)\b/.test(lower)) return "notifications";
  if (/\b(contact form|contact page|contact details|phone|whatsapp)\b/.test(lower)) return "contact";
  if (/\b(accounts?|login|log in|sign in|register|profile|members?)\b/.test(lower)) return "accounts";
  if (/\b(content|photos?|images?|menu|logo|catalogue|product list)\b/.test(lower)) return "content";
  if (/\b(domain|dns|registrar|web address)\b/.test(lower)) return "domain";
  return null;
}

export function keysInText(text: string): string[] {
  const items = text
    .split(/,|\bor\b|\band\b|\bvs\.?\b|\//i)
    .map((item) => item.trim())
    .filter(Boolean);
  const keys: string[] = [];
  for (const item of items) {
    const key = keyForItem(item);
    if (key && !keys.includes(key)) keys.push(key);
  }
  if (keys.length === 0) {
    const key = keyForItem(text);
    if (key) keys.push(key);
  }
  return keys;
}

export function providerFor(quote: string): "client" | "freelancer" | null {
  if (
    /\b(we|i|client|clients?)\b[^.!?]{0,24}\b(send|provide|supply|share|give|write|prepare|draft|hand over|handover)\b/i.test(
      quote,
    ) ||
    /\bclient (provides|supplies|sends|writes|prepares)\b/i.test(quote) ||
    /\bour (photos?|menu|logo|content|copy)\b/i.test(quote)
  ) {
    return "client";
  }
  if (
    /\b(you|freelancer|developer|designer)\b[^.!?]{0,24}\b(write|prepare|draft|source|create|provide|supply|send)\b/i.test(
      quote,
    ) ||
    /\bfreelancer (writes|prepares|provides|sources)\b/i.test(quote)
  ) {
    return "freelancer";
  }
  return null;
}

export function contentAssetFor(quote: string): string | null {
  const lower = quote.toLowerCase();
  if (/\bphotos?\b|\bimages?\b|\bpictures?\b/.test(lower)) return "photos";
  if (/\bmenu\b/.test(lower)) return "menu";
  if (/\blogo\b/.test(lower)) return "logo";
  if (/\bclass descriptions?\b/.test(lower)) return "class descriptions";
  if (/\bcatalogue\b|\bproduct list\b/.test(lower)) return "product list";
  if (/\bcontent\b/.test(lower)) return "content";
  return null;
}
