import type { DraftFact } from "./factDraft.js";
import { contentAssetFor, makeDraft, providerFor } from "./factDraft.js";
import type { TextSegment } from "./factText.js";

const pagePatterns: Array<[RegExp, string]> = [
  [/\bhomepage\b|\bhome page\b/i, "Home"],
  [/\babout (?:us|me|page)\b|\bpage about (?:us|me)\b|\bwho we are\b/i, "About"],
  [/\bcontact (?:us )?page\b/i, "Contact"],
  [/\bportfolio\b/i, "Portfolio"],
  [/\bgallery\b/i, "Gallery"],
  [/\bmenu page\b/i, "Menu"],
  [/\bservices? page\b/i, "Services"],
  [/\bblog page\b|\bnews page\b/i, "Blog"],
  [/\bfaqs?\b/i, "FAQ"],
  [/\bshop page\b/i, "Shop"],
  [/\bbooking page\b|\bbook page\b/i, "Booking"],
];

const numberWords = /\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+pages?\b/i;

function pageValue(clause: string): string | null {
  const names = pagePatterns.filter(([pattern]) => pattern.test(clause)).map(([, name]) => name);
  const countMatch = clause.match(numberWords);
  if (names.length === 0 && !countMatch) return null;
  const count = countMatch?.[1]
    ? `${countMatch[1].charAt(0).toUpperCase()}${countMatch[1].slice(1).toLowerCase()} ${countMatch[1].toLowerCase() === "one" ? "page" : "pages"}`
    : null;
  if (count && names.length > 0) return `${count}: ${names.join(", ")}`;
  if (count) return count;
  return `${names.join(", ")} ${names.length === 1 ? "page" : "pages"}`;
}

function pageFacts(clause: TextSegment): DraftFact[] {
  const value = pageValue(clause.text);
  if (!value) return [];
  const hedge = /\b(soon|maybe|might|possibly|perhaps|flexible|not sure|unsure)\b/i.test(clause.text);
  return [
    makeDraft(
      "pages",
      hedge ? "Unclear" : "Confirmed",
      hedge ? "A set of pages, still undecided" : value,
      clause,
      hedge ? "The pages are hedged or not settled." : "The client listed the pages they need.",
    ),
  ];
}

function assetFacts(clause: TextSegment): DraftFact[] {
  const facts: DraftFact[] = [];
  const text = clause.text;
  const provider = providerFor(text);
  const asset = contentAssetFor(text);

  if (/\bclass descriptions?\b/i.test(text)) {
    const value =
      provider === "freelancer"
        ? "Freelancer writes the class descriptions"
        : provider === "client"
          ? "Client supplies the class descriptions"
          : "Class descriptions";
    facts.push(makeDraft("classDescriptions", "Confirmed", value, clause, "The client mentions class descriptions."));
  }

  if (/\b(workshop|class|session|course) (timetable|schedule|calendar)\b|\btimetable\b|\bclass times?\b/i.test(text)) {
    facts.push(makeDraft("classSchedule", "Confirmed", "Workshop timetable", clause, "The client wants a workshop timetable."));
  }

  if (/\b(run|offer|teach|hold) (?:classes|workshops|classes and workshops)\b|\bclasses and workshops\b|\bour classes\b/i.test(text)) {
    facts.push(makeDraft("classOfferings", "Confirmed", "Classes and workshops", clause, "The client offers classes and workshops."));
  }

  if (asset && asset !== "class descriptions") {
    const negative = /\b(no|not|never|don't|do not)\b/i.test(text);
    if (!negative && (provider !== null || /\b(our|the) (photos?|menu|logo|images?|content|catalogue|product list)\b/i.test(text))) {
      const value =
        provider === "freelancer"
          ? `Freelancer writes the ${asset}`
          : asset === "photos"
            ? "Client supplies the photos"
            : asset === "menu"
              ? "Client supplies the menu"
              : asset === "logo"
                ? "Client supplies the logo"
                : asset === "product list"
                  ? "Client supplies the product list"
                  : "Client supplies the content";
      facts.push(makeDraft("content", "Confirmed", value, clause, "The client says who will supply this content."));
    }
  }

  if (/\b(copy|wording|written content|page text|product descriptions?|written copy)\b/i.test(text)) {
    const notificationCopy = /\b(receive|get|sent|send|emailed|email)\b[^.!?]{0,20}\bcopy\b/i.test(text);
    if (!notificationCopy) {
      const copyProvider =
        provider ?? (/\b(write|writes|writing|draft|prepare|prepares)\b/i.test(text) ? (/\byou\b/i.test(text) ? "freelancer" : null) : null);
      const value =
        copyProvider === "freelancer"
          ? "Freelancer writes the copy"
          : copyProvider === "client"
            ? "Client writes the copy"
            : "Written copy";
      facts.push(
        makeDraft(
          "writtenContent",
          copyProvider ? "Confirmed" : "Unclear",
          copyProvider ? value : "Written copy, supplier not decided",
          clause,
          copyProvider ? "The client says who will write the copy." : "The request mentions copy but not who supplies it.",
        ),
      );
    }
  }

  if (/\b(placeholder|lorem|stock photos?|dummy content|temporary content)\b/i.test(text)) {
    facts.push(
      makeDraft("placeholders", "Confirmed", "Placeholders allowed until final copy", clause, "The client accepts placeholder content."),
    );
  }

  return facts;
}

function contactFacts(clause: TextSegment): DraftFact[] {
  const text = clause.text;
  if (!/\b(contact form|contact page|contact details|phone number|get in touch|enquiries? (?:email|form)|email address|whatsapp)\b/i.test(text)) {
    return [];
  }
  if (/\b(no|not|never|don't|do not)\b/i.test(text)) return [];
  const form = /\bcontact form\b|\bget in touch form\b/i.test(text);
  const page = /\bcontact (?:us )?page\b/i.test(text);
  const email = /\bemail address\b|\benquiries? email\b/i.test(text);
  const phone = /\bphone\b/i.test(text);
  let value = "A contact route";
  if (/\bwhatsapp\b/i.test(text)) value = "Contact by WhatsApp";
  else if (form && email) value = "A contact form and email address";
  else if (form) value = "A contact form";
  else if (page) value = "A contact page";
  else if (phone) value = "Contact by phone";
  else if (email) value = "An email address";
  return [makeDraft("contact", "Confirmed", value, clause, "The client gives a way for customers to get in touch.")];
}

function notificationFacts(clause: TextSegment): DraftFact[] {
  const text = clause.text;
  if (/\bemail address\b|\bcontact email\b|\benquiries? email\b/i.test(text) && !/\bsend\b|\bnotify\b/i.test(text)) {
    return [];
  }
  if (/\b(receive|get|sent|send|emailed|email)\b[^.!?]{0,20}\bcopy\b/i.test(text)) {
    return [makeDraft("notifications", "Confirmed", "A copy sent to the client", clause, "The client wants a copy of each message.")];
  }
  if (
    /\b(send (?:any )?(?:emails?|messages?|confirmation|reminder|text)|automatic email|confirmation email|confirmation message|automatic reminder|send reminders?|sms|text message|notification)\b/i.test(
      text,
    )
  ) {
    const value = /\breminder\b/i.test(text)
      ? "Automatic reminders"
      : /\b(sms|text message)\b/i.test(text)
        ? "Automatic text messages"
        : /\bconfirmation\b/i.test(text)
          ? "Automatic confirmation messages"
          : "Automatic email notifications";
    return [makeDraft("notifications", "Confirmed", value, clause, "The client wants automatic messages sent.")];
  }
  return [];
}

function privacyFacts(clause: TextSegment): DraftFact[] {
  if (/\b(privacy policy|privacy page|gdpr|cookies?|terms and conditions|terms page|legal page|data policy)\b/i.test(clause.text)) {
    return [makeDraft("privacy", "Confirmed", "Privacy and legal pages", clause, "The client needs privacy or legal pages.")];
  }
  return [];
}

export function contentRules(clause: TextSegment): DraftFact[] {
  return [
    ...pageFacts(clause),
    ...assetFacts(clause),
    ...contactFacts(clause),
    ...notificationFacts(clause),
    ...privacyFacts(clause),
  ];
}
