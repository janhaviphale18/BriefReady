export interface FactDefinition {
  key: string;
  decisionKey: string;
  title: string;
  trigger: RegExp;
  decisive: RegExp;
  value: (quote: string) => string;
  core: boolean;
}

const months = [
  "january",
  "february",
  "march",
  "april",
  "may",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december",
];

const monthPattern = months.join("|");

export const datePattern = new RegExp(
  `\\b(\\d{1,2}(?:st|nd|rd|th)?\\s+(?:${monthPattern})|(?:${monthPattern})\\s+\\d{1,2}(?:st|nd|rd|th)?|${monthPattern}|\\d{4}-\\d{2}-\\d{2})\\b`,
  "i",
);

function titleCase(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();
}

export function dateText(quote: string): string | null {
  const dayFirst = quote.match(new RegExp(`\\b(\\d{1,2}(?:st|nd|rd|th)?)\\s+(${monthPattern})\\b`, "i"));
  if (dayFirst?.[1] && dayFirst[2]) return `${dayFirst[1]} ${titleCase(dayFirst[2])}`;
  const monthFirst = quote.match(new RegExp(`\\b(${monthPattern})\\s+(\\d{1,2}(?:st|nd|rd|th)?)\\b`, "i"));
  if (monthFirst?.[1] && monthFirst[2]) return `${monthFirst[2]} ${titleCase(monthFirst[1])}`;
  const month = quote.match(new RegExp(`\\b(${monthPattern})\\b`, "i"));
  if (month?.[1]) return month[1].charAt(0).toUpperCase() + month[1].slice(1).toLowerCase();
  return quote.match(/\b\d{4}-\d{2}-\d{2}\b/)?.[0] ?? null;
}

function pageCount(quote: string): string | null {
  const match = quote.match(/\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+pages?\b/i);
  if (!match?.[1]) return null;
  return `${titleCase(match[1])} ${match[1].toLowerCase() === "one" ? "page" : "pages"}`;
}

const pageNames: Array<[RegExp, string]> = [
  [/\bhome ?page\b|\bhome\b/i, "Home"],
  [/\babout (us|page)\b|\babout us\b/i, "About"],
  [/\bcontact (us|page)\b|\bcontact form\b/i, "Contact"],
  [/\bgallery\b/i, "Gallery"],
  [/\bmenu (page|section)\b|\bmenu\b/i, "Menu"],
  [/\bservices? (page|section)\b/i, "Services"],
  [/\bportfolio\b/i, "Portfolio"],
  [/\bblog\b/i, "Blog"],
  [/\bfaqs?\b/i, "FAQ"],
];

export function pagesValue(quote: string): string {
  const count = pageCount(quote);
  const names = pageNames.filter(([pattern]) => pattern.test(quote)).map(([, name]) => name);
  if (count && names.length > 0) return `${count}: ${names.join(", ")}`;
  if (count) return count;
  if (names.length > 0) return `${names.join(", ")} ${names.length === 1 ? "page" : "pages"}`;
  return "A set of pages";
}

export function assetValue(quote: string): string {
  const asset = quote.match(/\b(menu|photos?|images?|logo|prices?|catalogue|product list)\b/i)?.[1]?.toLowerCase();
  if (/\b(client|we|i)\b[^.]{0,20}\b(provide|supply|send|share)\b/i.test(quote)) {
    if (asset === "menu") return "Client supplies the menu";
    if (asset === "photos" || asset === "images") return "Client supplies the photos";
    if (asset === "logo") return "Client supplies the logo";
    return "Client supplies the content";
  }
  if (/\b(you|freelancer)\b[^.]{0,20}\b(write|prepare|source)\b/i.test(quote)) {
    return "Freelancer writes the content";
  }
  return "Website content";
}

export function writtenValue(quote: string): string {
  if (/\b(client|we|i)\b[^.]{0,20}\b(write|prepare|supply|send|provide)\b/i.test(quote)) {
    return "Client writes the copy";
  }
  if (/\b(you|freelancer)\b[^.]{0,20}\b(write|prepare|draft)\b/i.test(quote)) {
    return "Freelancer writes the copy";
  }
  return "Written copy";
}

export function paymentValue(quote: string): string {
  if (/\b(counter|in person|offline|cash|bank transfer|on collection|at the till)\b/i.test(quote)) {
    return "Payment taken offline";
  }
  return "Online payment";
}
