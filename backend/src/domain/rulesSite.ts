import type { DraftFact } from "./factDraft.js";
import { makeDraft } from "./factDraft.js";
import type { TextSegment } from "./factText.js";

const directionWords =
  /\b(modern|minimal|minimalist|clean|simple|bold|professional|creative|friendly|rustic|warm|elegant|luxury|premium|playful|vibrant|colourful|colorful|sleek|classic)\b/i;

function styleFacts(clause: TextSegment): DraftFact[] {
  const text = clause.text;
  const trigger =
    /\b(modern|minimal|minimalist|clean|simple|bold|professional|creative|friendly|rustic|warm|elegant|luxury|premium|playful|vibrant|colourful|colorful|sleek|classic|design|style|look|visual|brand|reference|figma|moodboard|colour palette|color palette)\b/i;
  if (!trigger.test(text)) return [];
  if (/\b(might|maybe|possibly|perhaps|not sure|unsure|flexible)\b/i.test(text)) {
    return [
      makeDraft(
        "style",
        "Unclear",
        "A visual direction, still undecided",
        clause,
        "The visual direction is hedged, so it is not a settled decision.",
      ),
    ];
  }
  if (/\b(reference|figma|brand guide|colour palette|color palette|moodboard|like https?:)\b/i.test(text)) {
    return [
      makeDraft("style", "Confirmed", "Reference-led design", clause, "The client supplied a design reference."),
      makeDraft("designDetails", "Confirmed", "Reference supplied", clause, "The client supplied a design reference."),
    ];
  }
  const word = text.match(directionWords)?.[1];
  if (word) {
    const direction = word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    return [
      makeDraft("style", "Confirmed", `${direction} visual direction`, clause, `“${word.toLowerCase()}” names a visual direction.`, {
        refinement: false,
      }),
      makeDraft(
        "designDetails",
        "Unclear",
        "Design details, still undecided",
        clause,
        "A style word is not a concrete design reference.",
      ),
    ];
  }
  return [
    makeDraft("style", "Unclear", "A visual direction, still undecided", clause, "The request mentions design but gives no direction."),
  ];
}

function hostingDomainFacts(clause: TextSegment): DraftFact[] {
  const text = clause.text;
  const facts: DraftFact[] = [];
  if (/\b(domain|dns|godaddy|namecheap|web address)\b/i.test(text)) {
    const owns =
      /\b(we|i|client)\b[^.!?]{0,24}\b(?:already\s+)?(?:own|have|bought|registered|possess|hold)\b[^.!?]{0,24}\bdomain\b/i.test(
        text,
      ) ||
      /\balready (?:have|own) (?:a |the )?domain\b/i.test(text) ||
      /\bour domain\b/i.test(text) ||
      /\bdomain\b[^.!?]{0,24}\b(?:is )?(?:owned|registered|already ours)\b/i.test(text);
    if (owns) {
      facts.push(makeDraft("domain", "Confirmed", "Client owns the domain", clause, "The client already owns the domain."));
    } else {
      facts.push(
        makeDraft(
          "domain",
          "Unclear",
          "Domain name and ownership, still to confirm",
          clause,
          "The request mentions a domain but ownership, DNS and registrar access are still open.",
        ),
      );
    }
  }
  if (/\b(hosting|host (?:it|the site|website)|hosted|server|vercel|netlify|aws|cloudflare|heroku|digitalocean)\b/i.test(text)) {
    const provider = text.match(/\b(vercel|netlify|aws|cloudflare|heroku|digitalocean)\b/i)?.[1];
    const value = provider
      ? `Hosting with ${provider.charAt(0).toUpperCase() + provider.slice(1).toLowerCase()}`
      : /\bhost (?:it|the site|website) (?:ourselves|yourself|themselves)\b|\bwe (?:will )?host\b/i.test(text)
        ? "Hosting handled by the client"
        : "Hosting handled";
    facts.push(makeDraft("hosting", "Confirmed", value, clause, "The client says how the site will be hosted."));
  }
  return facts;
}

function adminFacts(clause: TextSegment): DraftFact[] {
  const text = clause.text;
  const facts: DraftFact[] = [];
  if (/\b(cms|wordpress|dashboard|content admin|admin panel|edit (?:the )?(?:site|content)|manage (?:the )?content)\b/i.test(text)) {
    facts.push(makeDraft("admin", "Confirmed", "A content admin the client can use", clause, "The client wants to edit content themselves."));
    const platform = /\bcms\b/i.test(text)
      ? "CMS"
      : /\bwordpress\b/i.test(text)
        ? "WordPress"
        : /\bdashboard\b/i.test(text)
          ? "Dashboard"
          : "Content admin";
    facts.push(makeDraft("adminPlatform", "Confirmed", platform, clause, "The client named the admin platform."));
  }
  if (/\b(update service|monthly updates?|updates? after launch|changes? after launch|content updates?|regular updates?|ongoing updates?)\b/i.test(text)) {
    facts.push(makeDraft("updates", "Confirmed", "Updates after launch included", clause, "The client wants updates after launch."));
  }
  if (/\b(maintenance|maintain|support plan|care plan|ongoing support)\b/i.test(text)) {
    facts.push(makeDraft("maintenance", "Confirmed", "An ongoing maintenance plan", clause, "The client mentions maintenance."));
  }
  return facts;
}

function seoFacts(clause: TextSegment): DraftFact[] {
  if (/\b(seo|search engine|search ranking|meta tags?|rank on google|google ranking)\b/i.test(clause.text)) {
    return [makeDraft("seo", "Confirmed", "Search visibility setup", clause, "The client asks for search visibility work.")];
  }
  return [];
}

function finishFacts(clause: TextSegment): DraftFact[] {
  if (/\b(done when|finished when|complete when|acceptance checklist|acceptance criteria|sign off|sign-off|handover|ready when)\b/i.test(clause.text)) {
    return [makeDraft("finishLine", "Confirmed", "An agreed acceptance checklist", clause, "The client mentions handover or acceptance.")];
  }
  return [];
}

const noise =
  /\b(we run|we are|we're|i run|i am|i'm|our (?:bakery|studio|shop|business|restaurant))\b/i;

function freeformText(text: string): string | null {
  if (!/\b(need|want|should|must|has to|have to|include|add|support|show|allow|let|make sure|ensure|able to)\b/i.test(text)) {
    return null;
  }
  if (noise.test(text) && !/\b(need|want|should|must)\b/i.test(text)) return null;
  const phrase = text
    .replace(/^(?:and\s+|also\s+)?(?:we|i|they|you)\s+(?:also\s+)?(?:need|want|would like|require|expect)\s+/i, "")
    .replace(/^(?:also\s+)?(?:need|needs|want|wants|would like)\s+(?:to\s+)?/i, "")
    .replace(/^(?:the\s+)?(?:site|website)\s+(?:to be\s+|should\s+|must\s+)/i, "")
    .replace(/^(?:it\s+)(?:should\s+|must\s+)/i, "")
    .replace(/\bshould be able to\b/i, "")
    .replace(/[.!?]+$/, "")
    .trim();
  if (phrase.length < 4 || phrase.length > 100) return null;
  if (
    /\b(websites?|site)\b/i.test(phrase) &&
    !/\b(responsive|accessible|mobile|fast|secure|https|ssl|multilingual|search|blog|shop|booking|order|payment)\b/i.test(
      phrase,
    )
  ) {
    return null;
  }
  if (phrase.split(/\s+/).length < 2) return null;
  return phrase;
}

export function siteRules(clause: TextSegment): DraftFact[] {
  return [
    ...styleFacts(clause),
    ...hostingDomainFacts(clause),
    ...adminFacts(clause),
    ...seoFacts(clause),
    ...finishFacts(clause),
  ];
}

export function fallbackFacts(clause: TextSegment): DraftFact[] {
  const phrase = freeformText(clause.text);
  if (!phrase) return [];
  const title = phrase.charAt(0).toUpperCase() + phrase.slice(1);
  const key = `req-${phrase.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").split("-").slice(0, 5).join("-")}`;
  const hedged = /\b(maybe|might|possibly|perhaps|flexible|ideally)\b/i.test(clause.text);
  return [
    makeDraft(
      key,
      hedged ? "Unclear" : "Confirmed",
      title,
      clause,
      hedged ? "The requirement is hedged." : "The client stated this requirement directly.",
      { title, decisionKey: "other" },
    ),
  ];
}
