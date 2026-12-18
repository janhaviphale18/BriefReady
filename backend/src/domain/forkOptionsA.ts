import { option, type ForkOptionMap } from "./forkOption.js";

export const forkOptionsA: Pick<
  ForkOptionMap,
  "booking" | "ordering" | "payment" | "pages" | "launch" | "finishLine"
> = {
  booking: [
    option(
      "a",
      "Enquiry first",
      "Customers send a preferred date and you confirm by hand.",
      [
        { type: "field", label: "Preferred date" },
        { type: "field", label: "Party size" },
        { type: "button", label: "Send enquiry" },
        { type: "note", label: "You reply within one working day" },
      ],
      "Medium: one form, an inbox and a manual confirmation step.",
    ),
    option(
      "b",
      "Live slots",
      "Customers pick an available time slot and see it confirmed.",
      [
        { type: "slots", label: "Available today", items: ["12:00", "13:00", "19:00"] },
        { type: "field", label: "Party size" },
        { type: "button", label: "Book this slot" },
        { type: "note", label: "Availability must be kept current" },
      ],
      "High: availability rules, holds, confirmations and cancellations.",
    ),
  ],
  ordering: [
    option(
      "a",
      "Collection orders",
      "Customers order for collection only.",
      [
        { type: "gallery", label: "Menu", items: ["Flat white", "Croissant", "Lunch bowl"] },
        { type: "button", label: "Add to order" },
        { type: "note", label: "Collection window at checkout" },
      ],
      "Medium: a basket, a collection window and order notifications.",
    ),
    option(
      "b",
      "Delivery orders",
      "Customers order for delivery and enter an address.",
      [
        { type: "gallery", label: "Menu", items: ["Flat white", "Croissant", "Lunch bowl"] },
        { type: "field", label: "Delivery address" },
        { type: "price", label: "Delivery fee at checkout" },
        { type: "button", label: "Place order" },
      ],
      "High: delivery zones, fees, address checks and failed deliveries.",
    ),
  ],
  payment: [
    option(
      "a",
      "Pay separately",
      "No checkout. You invoice or take payment in person.",
      [
        { type: "price", label: "No payment on site" },
        { type: "button", label: "Request booking" },
        { type: "note", label: "Payment arranged directly" },
      ],
      "Low: no payment provider, no card data, no refund flow.",
    ),
    option(
      "b",
      "Pay online",
      "Customers pay a deposit or the full amount on the site.",
      [
        { type: "price", label: "Deposit at checkout" },
        { type: "field", label: "Card details" },
        { type: "button", label: "Pay now" },
        { type: "note", label: "Refunds need a written policy" },
      ],
      "High: provider setup, webhooks, refunds and payment testing.",
    ),
  ],
  pages: [
    option(
      "a",
      "One page",
      "A single scrolling page with the essentials.",
      [
        { type: "gallery", label: "Hero and gallery", items: ["Welcome", "Menu", "Find us"] },
        { type: "note", label: "All sections on one page" },
        { type: "button", label: "Get in touch" },
      ],
      "Low: one layout to design, build and proof.",
    ),
    option(
      "b",
      "Five pages",
      "Separate pages for home, menu, about, gallery and contact.",
      [
        { type: "gallery", label: "Page set", items: ["Home", "Menu", "About", "Gallery", "Contact"] },
        { type: "note", label: "Navigation and page-level copy" },
        { type: "button", label: "Book a table" },
      ],
      "High: five layouts, navigation, copy and page-by-page review.",
    ),
  ],
  launch: [
    option(
      "a",
      "Fixed date",
      "The site launches on the date the client names.",
      [
        { type: "note", label: "Launch by 20 January" },
        { type: "button", label: "Approve content" },
        { type: "note", label: "Late content moves the date" },
      ],
      "High: content must be final early and testing time is fixed.",
    ),
    option(
      "b",
      "Content-ready launch",
      "The site launches when the content and checks are ready.",
      [
        { type: "note", label: "Launch when approved" },
        { type: "field", label: "Content deadline" },
        { type: "button", label: "Confirm readiness" },
      ],
      "Medium: less date pressure, but the client cannot plan a campaign yet.",
    ),
  ],
  finishLine: [
    option(
      "a",
      "Pages are live",
      "The work is finished when every page is published.",
      [
        { type: "note", label: "Five pages published" },
        { type: "note", label: "Mobile check passed" },
        { type: "button", label: "Sign off" },
      ],
      "Low: a visual check, with no end-to-end journey test.",
    ),
    option(
      "b",
      "Journeys are tested",
      "The work is finished when the main customer journeys pass.",
      [
        { type: "note", label: "Booking tested end to end" },
        { type: "note", label: "Confirmation received" },
        { type: "button", label: "Accept handover" },
      ],
      "High: test data, real confirmations and fixes before handover.",
    ),
  ],
};
