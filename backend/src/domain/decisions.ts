import type { DecisionKey } from "../types.js";

export interface DecisionDefinition {
  key: DecisionKey;
  title: string;
  priority: number;
  optional: boolean;
  trigger: RegExp;
  question: string;
  fallbackValue: string;
  unclearValue: string;
  blocks: string[];
}

export const decisions: DecisionDefinition[] = [
  {
    key: "booking",
    title: "Booking flow",
    priority: 1,
    optional: true,
    trigger: /\b(book|booking|reserve|reservation|appointment|table booking|time slot|slots?)\b/i,
    question: "Should customers send an enquiry, or pick a live available time slot?",
    fallbackValue: "A booking flow",
    unclearValue: "A booking flow, enquiry or live slots",
    blocks: ["Booking form", "Booking confirmation message", "Availability calendar"],
  },
  {
    key: "ordering",
    title: "Ordering flow",
    priority: 1,
    optional: true,
    trigger: /\b(order online|online order|ordering|order (?:[a-z]+ ){0,2}online|delivery|takeaway|take-away|pickup|collection|checkout|basket|cart)\b/i,
    question: "Should customers order on the site for collection, delivery, or not at all?",
    fallbackValue: "An online ordering flow",
    unclearValue: "An online ordering flow",
    blocks: ["Order form", "Order confirmation message", "Collection or delivery choice"],
  },
  {
    key: "payment",
    title: "Online payment",
    priority: 2,
    optional: false,
    trigger: /\b(pay|payments?|checkout|deposit|stripe|razorpay|upi|card|refund)\b/i,
    question: "Do customers need to pay on the website, or do you collect payment separately?",
    fallbackValue: "Online payment",
    unclearValue: "Online payment, still undecided",
    blocks: ["Payment step", "Payment testing", "Refund handling"],
  },
  {
    key: "pages",
    title: "Pages",
    priority: 3,
    optional: false,
    trigger: /\b(pages?|homepage|home page|about page|contact page|sitemap)\b/i,
    question: "Which pages do you need, and what must each one do?",
    fallbackValue: "A set of pages",
    unclearValue: "A page count, still undecided",
    blocks: ["Sitemap", "Page wireframes", "Page content plan"],
  },
  {
    key: "launch",
    title: "Launch date",
    priority: 4,
    optional: false,
    trigger: /\b(soon|asap|launch|deadline|go live|by (january|february|march|april|may|june|july|august|september|october|november|december)|\d{1,2}(st|nd|rd|th)?\s+(january|february|march|april|may|june|july|august|september|october|november|december))\b/i,
    question: "What exact date do you need the site live?",
    fallbackValue: "A launch date",
    unclearValue: "A launch date, still undecided",
    blocks: ["Launch schedule", "Final QA date"],
  },
  {
    key: "finishLine",
    title: "Finish line",
    priority: 5,
    optional: false,
    trigger: /\b(done when|finished when|complete when|acceptance|sign off|sign-off|handover|ready when)\b/i,
    question: "What must work for you to call this finished?",
    fallbackValue: "An agreed finish line",
    unclearValue: "A finish line, still undecided",
    blocks: ["Acceptance checklist", "Handover", "Final invoice"],
  },
  {
    key: "content",
    title: "Content supplier",
    priority: 6,
    optional: false,
    trigger: /\b(content|copy|photos?|images?|menu|text|logo|brand assets?)\b/i,
    question: "Who supplies the text, photos and menu or product details?",
    fallbackValue: "Website content",
    unclearValue: "Content supply, still undecided",
    blocks: ["Final page copy", "Photography and assets"],
  },
  {
    key: "accounts",
    title: "User accounts",
    priority: 7,
    optional: false,
    trigger: /\b(login|log in|sign in|sign up|account|register|profile|members?)\b/i,
    question: "Do visitors need accounts, and what must an account let them do?",
    fallbackValue: "Customer accounts",
    unclearValue: "Customer accounts, still undecided",
    blocks: ["Sign-in screens", "Account data fields"],
  },
  {
    key: "notifications",
    title: "Notifications",
    priority: 8,
    optional: false,
    trigger: /\b(email|sms|whatsapp|notification|reminder|confirmation message|confirm by email)\b/i,
    question: "Which emails or messages should the site send, and to whom?",
    fallbackValue: "Automatic notifications",
    unclearValue: "Notifications, still undecided",
    blocks: ["Notification templates", "Sending trigger"],
  },
  {
    key: "cancellation",
    title: "Cancellation",
    priority: 9,
    optional: true,
    trigger: /\b(cancel|cancellation|reschedule|refund)\b/i,
    question: "Can customers cancel or reschedule, and what happens to any payment?",
    fallbackValue: "A cancellation policy",
    unclearValue: "A cancellation policy, still undecided",
    blocks: ["Cancellation flow", "Refund policy"],
  },
  {
    key: "style",
    title: "Visual style",
    priority: 10,
    optional: false,
    trigger: /\b(modern|design|style|look|clean|simple|minimal|bold|professional|creative|friendly|brand)\b/i,
    question: "Can you share a website whose look you like, and what you like about it?",
    fallbackValue: "A visual direction",
    unclearValue: "A visual direction, still undecided",
    blocks: ["Design mock-ups", "Design sign-off"],
  },
  {
    key: "hosting",
    title: "Hosting and domain",
    priority: 11,
    optional: false,
    trigger: /\b(hosting|host|domain|server|vercel|netlify|godaddy|dns)\b/i,
    question: "Who owns the domain, and where should the site be hosted?",
    fallbackValue: "Hosting and a domain",
    unclearValue: "Hosting and domain, still undecided",
    blocks: ["Domain connection", "Hosting setup"],
  },
  {
    key: "updates",
    title: "Updates after launch",
    priority: 12,
    optional: false,
    trigger: /\b(update|updates|maintenance|edit the site|edit content|cms|wordpress)\b/i,
    question: "Who updates the site after launch, and how often?",
    fallbackValue: "An update process",
    unclearValue: "Updates after launch, still undecided",
    blocks: ["Update process", "Handover notes"],
  },
];

export const decisionByKey = new Map(decisions.map((decision) => [decision.key, decision]));

export function decisionTitle(key: DecisionKey): string {
  return decisionByKey.get(key)?.title ?? key;
}

export function isDecisionKey(value: string): value is DecisionKey {
  return decisionByKey.has(value as DecisionKey);
}

export function optionalRelevance(text: string, key: DecisionKey): boolean {
  const decision = decisionByKey.get(key);
  if (!decision) return false;
  if (key === "cancellation") {
    return (
      decision.trigger.test(text) ||
      /\b(book|booking|reserve|reservation|appointment|order online|ordering|delivery|takeaway)\b/i.test(text)
    );
  }
  return decision.trigger.test(text);
}
