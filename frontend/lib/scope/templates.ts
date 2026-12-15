import type { DecisionKey } from "../types";

export interface TemplateVariant {
  value: string;
  deliverables: string[];
  acceptance: string[];
}

export interface DecisionTemplate {
  key: DecisionKey;
  title: string;
  priority: number;
  optional: boolean;
  question: string;
  short: string;
  fallbackValue: string;
  unclearValue: string;
  trigger: RegExp;
  dependsOn: DecisionKey[];
  variantA: TemplateVariant;
  variantB: TemplateVariant;
}

export const decisionTemplates: DecisionTemplate[] = [
  {
    key: "booking",
    title: "Booking flow",
    priority: 1,
    optional: true,
    question: "Should customers send an enquiry, or pick a live available time slot?",
    short: "Enquiry or live slots",
    fallbackValue: "A booking flow",
    unclearValue: "A booking flow, enquiry or live slots",
    trigger: /\b(book|booking|reserve|reservation|appointment|table booking|time slot|slots?)\b/i,
    dependsOn: ["payment", "notifications", "cancellation"],
    variantA: {
      value: "Enquiry form with manual confirmation",
      deliverables: ["Booking enquiry form", "Manual confirmation message"],
      acceptance: ["An enquiry reaches the owner with the requested date and party size."],
    },
    variantB: {
      value: "Live availability with slot reservation",
      deliverables: ["Availability calendar", "Slot reservation", "Double-booking prevention"],
      acceptance: ["Two customers cannot reserve the same slot at the same time."],
    },
  },
  {
    key: "ordering",
    title: "Ordering flow",
    priority: 1,
    optional: true,
    question: "Should customers order on the site for collection, delivery, or not at all?",
    short: "Collection, delivery or none",
    fallbackValue: "An online ordering flow",
    unclearValue: "An online ordering flow",
    trigger: /\b(order online|online order|ordering|delivery|takeaway|take-away|pickup|checkout|basket|cart)\b/i,
    dependsOn: ["payment", "notifications", "cancellation"],
    variantA: {
      value: "Collection ordering",
      deliverables: ["Order form", "Collection time choice", "Order confirmation message"],
      acceptance: ["An order records the items, collection time and customer contact."],
    },
    variantB: {
      value: "Delivery ordering",
      deliverables: ["Delivery address form", "Delivery fee rules", "Delivery radius check"],
      acceptance: ["An address outside the delivery radius is refused before payment."],
    },
  },
  {
    key: "payment",
    title: "Online payment",
    priority: 2,
    optional: false,
    question: "Do customers need to pay on the website, or do you collect payment separately?",
    short: "Pay online or separately",
    fallbackValue: "Online payment",
    unclearValue: "Online payment, still undecided",
    trigger: /\b(pay|payments?|checkout|deposit|stripe|razorpay|upi|card|refund)\b/i,
    dependsOn: [],
    variantA: {
      value: "Pay online",
      deliverables: ["Payment step", "Payment provider integration", "Refund handling"],
      acceptance: ["A test payment succeeds and a refund returns to the same method."],
    },
    variantB: {
      value: "Pay separately",
      deliverables: ["Manual payment note", "Payment status field"],
      acceptance: ["The owner can mark an order as paid after receiving payment elsewhere."],
    },
  },
  {
    key: "pages",
    title: "Pages",
    priority: 3,
    optional: false,
    question: "Which pages do you need, and what must each one do?",
    short: "How many pages",
    fallbackValue: "A set of pages",
    unclearValue: "A page count, still undecided",
    trigger: /\b(pages?|homepage|home page|about page|contact page|sitemap)\b/i,
    dependsOn: ["content", "style"],
    variantA: {
      value: "A single landing page",
      deliverables: ["Landing page", "Contact section"],
      acceptance: ["Every navigation link on the page reaches a real section."],
    },
    variantB: {
      value: "A small multi-page site",
      deliverables: ["Home page", "About page", "Contact page", "Shared navigation"],
      acceptance: ["Every page has a unique title and working navigation."],
    },
  },
  {
    key: "launch",
    title: "Launch date",
    priority: 4,
    optional: false,
    question: "What exact date do you need the site live?",
    short: "The exact date",
    fallbackValue: "A launch date",
    unclearValue: "A launch date, still undecided",
    trigger: /\b(soon|asap|launch|deadline|go live|by (january|february|march|april|may|june|july|august|september|october|november|december)|\d{1,2}(st|nd|rd|th)?\s+(january|february|march|april|may|june|july|august|september|october|november|december))\b/i,
    dependsOn: ["pages", "content", "finishLine"],
    variantA: {
      value: "A fixed launch date",
      deliverables: ["Launch checklist with a fixed date"],
      acceptance: ["The agreed date is written down and the owner confirms it."],
    },
    variantB: {
      value: "A launch window",
      deliverables: ["Launch checklist with a two-week window"],
      acceptance: ["The owner agrees the window and the first available date is recorded."],
    },
  },
  {
    key: "finishLine",
    title: "Finish line",
    priority: 5,
    optional: false,
    question: "What must work for you to call this finished?",
    short: "What finished means",
    fallbackValue: "An agreed finish line",
    unclearValue: "A finish line, still undecided",
    trigger: /\b(done when|finished when|complete when|acceptance|sign off|sign-off|handover|ready when)\b/i,
    dependsOn: ["pages"],
    variantA: {
      value: "A short acceptance list",
      deliverables: ["Acceptance checklist"],
      acceptance: ["The owner signs off each listed item in one review."],
    },
    variantB: {
      value: "A formal handover",
      deliverables: ["Acceptance checklist", "Handover pack with access details"],
      acceptance: ["Access, hosting and content ownership are handed over and confirmed."],
    },
  },
  {
    key: "content",
    title: "Content supplier",
    priority: 6,
    optional: false,
    question: "Who supplies the text, photos and menu or product details?",
    short: "Who writes and supplies",
    fallbackValue: "Website content",
    unclearValue: "Content supply, still undecided",
    trigger: /\b(content|copy|photos?|images?|menu|text|logo|brand assets?)\b/i,
    dependsOn: [],
    variantA: {
      value: "The client supplies content",
      deliverables: ["Content checklist for the client"],
      acceptance: ["Every page has approved copy and images before build review."],
    },
    variantB: {
      value: "The freelancer writes content",
      deliverables: ["Copywriting pass", "Image selection"],
      acceptance: ["The client approves the written copy in one review."],
    },
  },
  {
    key: "accounts",
    title: "User accounts",
    priority: 7,
    optional: false,
    question: "Do visitors need accounts, and what must an account let them do?",
    short: "Sign-in or none",
    fallbackValue: "Customer accounts",
    unclearValue: "Customer accounts, still undecided",
    trigger: /\b(login|log in|sign in|sign up|account|register|profile|members?)\b/i,
    dependsOn: [],
    variantA: {
      value: "No accounts",
      deliverables: ["Guest checkout or enquiry path"],
      acceptance: ["A visitor can complete the main action without creating an account."],
    },
    variantB: {
      value: "Customer accounts",
      deliverables: ["Sign-in screens", "Account data fields", "Password reset"],
      acceptance: ["A customer can sign in, reset a password and see their own data only."],
    },
  },
  {
    key: "notifications",
    title: "Notifications",
    priority: 8,
    optional: false,
    question: "Which emails or messages should the site send, and to whom?",
    short: "Which messages",
    fallbackValue: "Automatic notifications",
    unclearValue: "Notifications, still undecided",
    trigger: /\b(email|sms|whatsapp|notification|reminder|confirmation message|confirm by email)\b/i,
    dependsOn: [],
    variantA: {
      value: "One confirmation email",
      deliverables: ["Confirmation email template", "Sending trigger"],
      acceptance: ["A completed action sends one email to the customer and one to the owner."],
    },
    variantB: {
      value: "Confirmation and reminder messages",
      deliverables: ["Confirmation email template", "Reminder email template", "Sending schedule"],
      acceptance: ["A reminder is sent once at the agreed time and not duplicated."],
    },
  },
  {
    key: "cancellation",
    title: "Cancellation",
    priority: 9,
    optional: true,
    question: "Can customers cancel or reschedule, and what happens to any payment?",
    short: "Cancel or reschedule",
    fallbackValue: "A cancellation policy",
    unclearValue: "A cancellation policy, still undecided",
    trigger: /\b(cancel|cancellation|reschedule|refund)\b/i,
    dependsOn: ["booking", "ordering", "payment"],
    variantA: {
      value: "Manual cancellation",
      deliverables: ["Cancellation instructions", "Owner notification"],
      acceptance: ["A cancellation request reaches the owner and the slot is released."],
    },
    variantB: {
      value: "Self-service cancellation",
      deliverables: ["Cancellation flow", "Refund policy screen"],
      acceptance: ["A customer cancels without contacting the owner and the policy is shown first."],
    },
  },
  {
    key: "style",
    title: "Visual style",
    priority: 10,
    optional: false,
    question: "Can you share a website whose look you like, and what you like about it?",
    short: "The look",
    fallbackValue: "A visual direction",
    unclearValue: "A visual direction, still undecided",
    trigger: /\b(modern|design|style|look|clean|simple|minimal|bold|professional|creative|friendly|brand)\b/i,
    dependsOn: ["content"],
    variantA: {
      value: "A simple typographic direction",
      deliverables: ["Type and colour direction"],
      acceptance: ["The owner approves one direction before page design starts."],
    },
    variantB: {
      value: "A custom visual direction",
      deliverables: ["Moodboard", "Design mock-ups"],
      acceptance: ["The owner signs off the mock-ups before build."],
    },
  },
  {
    key: "hosting",
    title: "Hosting and domain",
    priority: 11,
    optional: false,
    question: "Who owns the domain, and where should the site be hosted?",
    short: "Where it lives",
    fallbackValue: "Hosting and a domain",
    unclearValue: "Hosting and domain, still undecided",
    trigger: /\b(hosting|host|domain|server|vercel|netlify|godaddy|dns)\b/i,
    dependsOn: ["pages"],
    variantA: {
      value: "The client owns hosting and domain",
      deliverables: ["Deployment instructions"],
      acceptance: ["The owner can deploy a new version using the written instructions."],
    },
    variantB: {
      value: "The freelancer manages hosting",
      deliverables: ["Hosting setup", "Domain connection"],
      acceptance: ["The site loads on the agreed domain with a valid certificate."],
    },
  },
  {
    key: "updates",
    title: "Updates after launch",
    priority: 12,
    optional: false,
    question: "Who updates the site after launch, and how often?",
    short: "Who updates it",
    fallbackValue: "An update process",
    unclearValue: "Updates after launch, still undecided",
    trigger: /\b(update|updates|maintenance|edit the site|edit content|cms|wordpress)\b/i,
    dependsOn: ["hosting", "content"],
    variantA: {
      value: "The freelancer updates on request",
      deliverables: ["Update request process"],
      acceptance: ["The owner knows how to request a change and the response time is written down."],
    },
    variantB: {
      value: "The client edits content",
      deliverables: ["Content editing screen", "Editor guide"],
      acceptance: ["The owner edits one page without help and the change appears on the site."],
    },
  },
];

export const decisionTemplateByKey = new Map<string, DecisionTemplate>(
  decisionTemplates.map((template) => [template.key, template]),
);

export function variantFor(template: DecisionTemplate, tag: "a" | "b"): TemplateVariant {
  return tag === "a" ? template.variantA : template.variantB;
}
