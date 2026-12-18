import type { DraftFact } from "./factDraft.js";
import { makeDraft } from "./factDraft.js";
import type { TextSegment } from "./factText.js";

function withoutSubordinateBooking(text: string): string {
  return text.replace(
    /\b(when|if|once|before|after|while)\s+(?:they|customers?|clients?|people|you|someone)\s+(?:book|order|pay|reserve|checkout)\b[^,.;]*/gi,
    " ",
  );
}

function paymentFacts(clause: TextSegment): DraftFact[] {
  const facts: DraftFact[] = [];
  const text = clause.text;

  if (/\b(counter|in person|offline|cash|bank transfer|on collection|at the till|pay separately)\b/i.test(text)) {
    facts.push(
      makeDraft("paymentMethod", "Confirmed", "Payment taken offline", clause, "The client takes payment in person or offline."),
    );
  }
  if (/\bdeposit\b/i.test(text)) {
    facts.push(
      makeDraft("onlineDeposit", "Confirmed", "An online deposit", clause, "The client asks for a deposit."),
    );
  }
  if (
    /\b(online payment|payment integration|payment gateway|pay online|pay by card|card payment|stripe|razorpay|upi)\b/i.test(
      text,
    ) &&
    !/\b(no|not|never|don't|do not)\b/i.test(text)
  ) {
    facts.push(makeDraft("onlinePayment", "Confirmed", "Online payment", clause, "The client asks for online payment."));
  }
  return facts;
}

function bookingFacts(clause: TextSegment): DraftFact[] {
  const text = withoutSubordinateBooking(clause.text);
  if (!/\b(book|booking|reserve|reservation|appointment|table booking|time slots?|live slots?|choose a slot|pick a slot|availability|calendar)\b/i.test(text)) {
    return [];
  }
  if (/\b(book|booking|reserve|reservation|appointment)\b/i.test(text) && /\bconfirmation\b/i.test(text) && !/\b(book|choose|slot|table|class)\b/i.test(text)) {
    return [];
  }
  const hedge = /\b(soon|asap|maybe|might|possibly|perhaps|flexible|not sure|unsure|later)\b/i.test(text);
  if (/\b(time slot|live slot|choose a slot|pick a slot|live availability|availability calendar)\b/i.test(text)) {
    return [
      makeDraft("booking", "Confirmed", "Customers choose a live time slot", clause, "The client wants customers to choose a live slot."),
      makeDraft("bookingMethod", "Confirmed", "Live time slots", clause, "The client chose live time slots."),
    ];
  }
  if (/\b(enquiry|enquire|request form)\b/i.test(text)) {
    return [
      makeDraft("booking", "Confirmed", "Customers send an enquiry", clause, "The client wants customers to send an enquiry."),
      makeDraft("bookingMethod", "Confirmed", "Enquiry form", clause, "The client chose an enquiry form."),
    ];
  }
  if (hedge) {
    return [
      makeDraft(
        "booking",
        "Unclear",
        "A booking flow, enquiry or live slots",
        clause,
        "Booking is hedged or has only a relative timing, so the flow is not decided.",
      ),
    ];
  }
  const value = /\bclass(es)?\b/i.test(text)
    ? "Online class booking"
    : /\btables?\b/i.test(text)
      ? "Online table booking"
      : "Online booking";
  return [
    makeDraft("booking", "Confirmed", value, clause, "The client wants customers to book."),
    makeDraft(
      "bookingMethod",
      "Unclear",
      "Booking method, still undecided",
      clause,
      "The request does not say whether customers send an enquiry or choose a live slot.",
    ),
  ];
}

function orderingFacts(clause: TextSegment): DraftFact[] {
  const text = clause.text;
  const facts: DraftFact[] = [];
  const ordering =
    /\b(order (?:cakes|food|products?|online)|order online|online orders?|online ordering|ordering flow|takeaway|take-away)\b/i.test(
      text,
    );
  if (ordering) {
    facts.push(
      makeDraft("ordering", "Confirmed", "Online ordering", clause, "The client wants customers to order online."),
    );
  }
  const shop =
    /\b(online shop|web ?shop|want a shop|need a shop|have a shop|a shop on|shop for|sell (?:online|products?|pieces|items?)|e-?commerce|checkout|basket|cart|online store)\b/i.test(
      text,
    );
  if (shop) {
    facts.push(makeDraft("shop", "Confirmed", "Online shop", clause, "The client wants an online shop."));
  }
  if (/\b(deliver|delivery|shipping|ship|pickup|pick up|collection|click and collect)\b/i.test(text)) {
    const delivery = /\b(deliver|delivery|shipping|ship)\b/i.test(text);
    facts.push(
      makeDraft(
        "delivery",
        "Confirmed",
        delivery ? "Delivery offered" : "Collection only",
        clause,
        delivery ? "The client wants delivery." : "Orders are collected in person.",
      ),
    );
  }
  return facts;
}

function accountsFacts(clause: TextSegment): DraftFact[] {
  const cleaned = clause.text.replace(
    /\b(registrar|domain|hosting|bank|email|social media|instagram|facebook)\s+accounts?\b/gi,
    " ",
  );
  if (
    /\b(login|log in|sign in|sign up|sign-up|register|profile|members?|customer accounts?|user accounts?|client accounts?)\b/i.test(
      cleaned,
    )
  ) {
    return [makeDraft("accounts", "Confirmed", "Customer accounts", clause, "The client wants customer accounts.")];
  }
  return [];
}

function cancellationFacts(clause: TextSegment): DraftFact[] {
  if (/\b(cancel|cancellation|reschedule|refund)\b/i.test(clause.text)) {
    return [
      makeDraft("cancellation", "Confirmed", "Customers can cancel or reschedule", clause, "The client mentions cancellation or refunds."),
    ];
  }
  return [];
}

export function commerceFacts(clause: TextSegment): DraftFact[] {
  return [
    ...paymentFacts(clause),
    ...bookingFacts(clause),
    ...orderingFacts(clause),
    ...accountsFacts(clause),
    ...cancellationFacts(clause),
  ];
}
