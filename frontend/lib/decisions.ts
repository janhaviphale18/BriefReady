import type { DecisionKey, ForkCard, ForkOption, PreviewBlock } from "./types";

export interface DecisionDefinition {
  key: DecisionKey;
  title: string;
  priority: number;
  optional: boolean;
  question: string;
  short: string;
}

export const decisions: DecisionDefinition[] = [
  {
    key: "booking",
    title: "Booking flow",
    priority: 1,
    optional: true,
    question: "Should customers send an enquiry, or pick a live available time slot?",
    short: "Enquiry or live slots",
  },
  {
    key: "ordering",
    title: "Ordering flow",
    priority: 1,
    optional: true,
    question: "Should customers order on the site for collection, delivery, or not at all?",
    short: "Collection, delivery or none",
  },
  {
    key: "payment",
    title: "Online payment",
    priority: 2,
    optional: false,
    question: "Do customers need to pay on the website, or do you collect payment separately?",
    short: "Pay online or separately",
  },
  {
    key: "pages",
    title: "Pages",
    priority: 3,
    optional: false,
    question: "Which pages do you need, and what must each one do?",
    short: "How many pages",
  },
  {
    key: "launch",
    title: "Launch date",
    priority: 4,
    optional: false,
    question: "What exact date do you need the site live?",
    short: "The exact date",
  },
  {
    key: "finishLine",
    title: "Finish line",
    priority: 5,
    optional: false,
    question: "What must work for you to call this finished?",
    short: "What finished means",
  },
  {
    key: "content",
    title: "Content supplier",
    priority: 6,
    optional: false,
    question: "Who supplies the text, photos and menu or product details?",
    short: "Who writes and supplies",
  },
  {
    key: "accounts",
    title: "User accounts",
    priority: 7,
    optional: false,
    question: "Do visitors need accounts, and what must an account let them do?",
    short: "Sign-in or none",
  },
  {
    key: "notifications",
    title: "Notifications",
    priority: 8,
    optional: false,
    question: "Which emails or messages should the site send, and to whom?",
    short: "What gets sent",
  },
  {
    key: "cancellation",
    title: "Cancellation",
    priority: 9,
    optional: true,
    question: "Can customers cancel or reschedule, and what happens to any payment?",
    short: "Cancel or call",
  },
  {
    key: "style",
    title: "Visual style",
    priority: 10,
    optional: false,
    question: "Can you share a website whose look you like, and what you like about it?",
    short: "Quiet or bold",
  },
  {
    key: "hosting",
    title: "Hosting and domain",
    priority: 11,
    optional: false,
    question: "Who owns the domain, and where should the site be hosted?",
    short: "Where it lives",
  },
  {
    key: "updates",
    title: "Updates after launch",
    priority: 12,
    optional: false,
    question: "Who updates the site after launch, and how often?",
    short: "Who edits later",
  },
];

export const decisionByKey = new Map(decisions.map((decision) => [decision.key, decision]));

export function decisionFor(key: DecisionKey): DecisionDefinition {
  const decision = decisionByKey.get(key);
  if (!decision) throw new Error(`Unknown decision: ${key}`);
  return decision;
}

export function sortByPriority(keys: DecisionKey[]): DecisionKey[] {
  return [...keys].sort((left, right) => decisionFor(left).priority - decisionFor(right).priority);
}

function option(
  id: "a" | "b",
  title: string,
  summary: string,
  blocks: PreviewBlock[],
  workImpact: string,
): ForkOption {
  return { id, title, summary, blocks, workImpact };
}

export const forkTemplates: Record<DecisionKey, [ForkOption, ForkOption]> = {
  booking: [
    option("a", "Enquiry first", "Customers send a preferred date and you confirm by hand.", [
      { type: "field", label: "Preferred date" },
      { type: "field", label: "Party size" },
      { type: "button", label: "Send enquiry" },
      { type: "note", label: "You reply within one working day" },
    ], "Medium: one form, an inbox and a manual confirmation step."),
    option("b", "Live slots", "Customers pick an available time and see it confirmed.", [
      { type: "slots", label: "Available today", items: ["12:00", "13:00", "19:00"] },
      { type: "field", label: "Party size" },
      { type: "button", label: "Book this slot" },
      { type: "note", label: "Availability must be kept current" },
    ], "High: availability rules, holds, confirmations and cancellations."),
  ],
  ordering: [
    option("a", "Collection orders", "Customers order for collection only.", [
      { type: "gallery", label: "Menu", items: ["Flat white", "Croissant", "Lunch bowl"] },
      { type: "button", label: "Add to order" },
      { type: "note", label: "Collection window at checkout" },
    ], "Medium: a basket, a collection window and order notifications."),
    option("b", "Delivery orders", "Customers order for delivery and enter an address.", [
      { type: "gallery", label: "Menu", items: ["Flat white", "Croissant", "Lunch bowl"] },
      { type: "field", label: "Delivery address" },
      { type: "price", label: "Delivery fee at checkout" },
      { type: "button", label: "Place order" },
    ], "High: delivery zones, fees, address checks and failed deliveries."),
  ],
  payment: [
    option("a", "Pay separately", "No checkout. You invoice or take payment in person.", [
      { type: "price", label: "No payment on site" },
      { type: "button", label: "Request booking" },
      { type: "note", label: "Payment arranged directly" },
    ], "Low: no payment provider, no card data, no refund flow."),
    option("b", "Pay online", "Customers pay a deposit or the full amount on the site.", [
      { type: "price", label: "Deposit at checkout" },
      { type: "field", label: "Card details" },
      { type: "button", label: "Pay now" },
      { type: "note", label: "Refunds need a written policy" },
    ], "High: provider setup, webhooks, refunds and payment testing."),
  ],
  pages: [
    option("a", "One page", "A single scrolling page with the essentials.", [
      { type: "gallery", label: "Sections", items: ["Welcome", "Menu", "Find us"] },
      { type: "note", label: "All sections on one page" },
      { type: "button", label: "Get in touch" },
    ], "Low: one layout to design, build and proof."),
    option("b", "Five pages", "Separate pages for home, menu, about, gallery and contact.", [
      { type: "gallery", label: "Page set", items: ["Home", "Menu", "About", "Gallery", "Contact"] },
      { type: "note", label: "Navigation and page-level copy" },
      { type: "button", label: "Book a table" },
    ], "High: five layouts, navigation, copy and page-by-page review."),
  ],
  launch: [
    option("a", "Fixed date", "The site launches on the date the client names.", [
      { type: "note", label: "Launch by 20 January" },
      { type: "button", label: "Approve content" },
      { type: "note", label: "Late content moves the date" },
    ], "High: content must be final early and testing time is fixed."),
    option("b", "Content-ready launch", "The site launches when content and checks are ready.", [
      { type: "note", label: "Launch when approved" },
      { type: "field", label: "Content deadline" },
      { type: "button", label: "Confirm readiness" },
    ], "Medium: less date pressure, but the client cannot plan a campaign yet."),
  ],
  finishLine: [
    option("a", "Pages are live", "The work is finished when every page is published.", [
      { type: "note", label: "Five pages published" },
      { type: "note", label: "Mobile check passed" },
      { type: "button", label: "Sign off" },
    ], "Low: a visual check, with no end-to-end journey test."),
    option("b", "Journeys are tested", "The work is finished when the main customer journeys pass.", [
      { type: "note", label: "Booking tested end to end" },
      { type: "note", label: "Confirmation received" },
      { type: "button", label: "Accept handover" },
    ], "High: test data, real confirmations and fixes before handover."),
  ],
  content: [
    option("a", "Client supplies", "The client writes copy and provides photos and the menu.", [
      { type: "gallery", label: "Supplied assets", items: ["Menu", "Photos", "About text"] },
      { type: "note", label: "Final copy needed before build" },
      { type: "button", label: "Upload content" },
    ], "Low: the freelancer places content, but waits for it."),
    option("b", "Freelancer writes", "The freelancer writes copy and sources suitable photos.", [
      { type: "gallery", label: "Draft content", items: ["Home copy", "Menu copy", "Photo set"] },
      { type: "price", label: "Copywriting quoted separately" },
      { type: "button", label: "Approve copy" },
    ], "High: interviews, drafts, photo licensing and two review rounds."),
  ],
  accounts: [
    option("a", "No accounts", "Visitors use the site without signing in.", [
      { type: "note", label: "No password or profile" },
      { type: "button", label: "Continue" },
      { type: "note", label: "Bookings use a name and email" },
    ], "Low: no account screens, reset flow or stored profile data."),
    option("b", "Customer accounts", "Customers create an account to manage their activity.", [
      { type: "field", label: "Email address" },
      { type: "field", label: "Password" },
      { type: "button", label: "Create account" },
      { type: "note", label: "Password reset required" },
    ], "High: sign-in, reset, account screens and privacy work."),
  ],
  notifications: [
    option("a", "On-screen only", "The confirmation appears on screen and nowhere else.", [
      { type: "note", label: "Confirmed on screen" },
      { type: "button", label: "Done" },
    ], "Low: no email service or deliverability testing."),
    option("b", "Email confirmation", "The customer and the client both receive an email.", [
      { type: "field", label: "Email address" },
      { type: "button", label: "Send confirmation" },
      { type: "note", label: "Check junk folder" },
    ], "Medium: email templates, sending domain and delivery checks."),
  ],
  cancellation: [
    option("a", "Call to cancel", "Customers cancel by phone and the client updates the diary.", [
      { type: "note", label: "Cancellation by phone" },
      { type: "button", label: "Call us" },
      { type: "note", label: "No refund automation" },
    ], "Low: a policy and a manual process."),
    option("b", "Cancel online", "Customers cancel or reschedule from their confirmation.", [
      { type: "field", label: "Booking reference" },
      { type: "button", label: "Cancel booking" },
      { type: "note", label: "Refund rules apply" },
    ], "High: cancellation windows, refunds and diary updates."),
  ],
  style: [
    option("a", "Quiet and editorial", "A calm layout with generous space and restrained type.", [
      { type: "gallery", label: "Quiet direction", items: ["Warm paper", "Large type", "Few effects"] },
      { type: "note", label: "Photography carries the page" },
      { type: "button", label: "View menu" },
    ], "Medium: custom typography and a considered photo crop."),
    option("b", "Bold and image-led", "A high-contrast layout with large images and movement.", [
      { type: "gallery", label: "Bold direction", items: ["Full-bleed photos", "Bright accents", "Motion"] },
      { type: "note", label: "Needs strong photography" },
      { type: "button", label: "Book now" },
    ], "High: art direction, motion and more review rounds."),
  ],
  hosting: [
    option("a", "Existing host", "The site stays on the hosting and domain the client already pays for.", [
      { type: "note", label: "Existing domain" },
      { type: "note", label: "Existing host login needed" },
      { type: "button", label: "Connect" },
    ], "Medium: access, DNS and an unfamiliar hosting setup."),
    option("b", "New managed host", "The site moves to a managed host chosen for this build.", [
      { type: "note", label: "New hosting account" },
      { type: "price", label: "Monthly hosting cost" },
      { type: "button", label: "Set up hosting" },
    ], "Medium: a new account, DNS migration and a small monthly cost."),
  ],
  updates: [
    option("a", "Freelancer updates", "The freelancer makes changes on request after launch.", [
      { type: "note", label: "Email change requests" },
      { type: "price", label: "Updates billed hourly" },
      { type: "button", label: "Request a change" },
    ], "Low: no editing interface, but the client depends on you."),
    option("b", "Client edits", "The client edits pages through a content management system.", [
      { type: "field", label: "Page title" },
      { type: "field", label: "Body text" },
      { type: "button", label: "Publish" },
      { type: "note", label: "Training and permissions needed" },
    ], "High: CMS setup, content modelling and training."),
  ],
};

export function templateFork(key: DecisionKey): ForkCard {
  const decision = decisionFor(key);
  return {
    decisionKey: key,
    question: decision.question,
    options: forkTemplates[key],
    source: "template",
  };
}
