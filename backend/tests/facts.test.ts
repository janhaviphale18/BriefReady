import { describe, expect, it } from "vitest";
import { extractFacts } from "../src/domain/extractFacts.js";
import { readReplyDetails } from "../src/domain/rules.js";
import { isBareAffirmation } from "../src/validators/proposal.js";

function factFor(text: string, key: string) {
  return extractFacts(text).find((fact) => fact.key === key);
}

describe("atomic fact extraction", () => {
  it("keeps counts, page names and exact offsets", () => {
    const text = "We need a homepage, gallery and contact page.";
    const pages = factFor(text, "pages");
    expect(pages?.status).toBe("Confirmed");
    expect(pages?.value).toContain("Home");
    expect(pages?.value).toContain("Gallery");
    expect(pages?.value).toContain("Contact");
    expect(text.slice(pages?.start ?? 0, pages?.end ?? 0)).toBe(pages?.quote);
  });

  it("separates hosting from the domain", () => {
    const text = "We already have a domain and will use Vercel for hosting.";
    expect(factFor(text, "domain")).toMatchObject({
      status: "Confirmed",
      value: "Client owns the domain",
    });
    expect(factFor(text, "hosting")).toMatchObject({ status: "Confirmed" });
  });

  it("separates contact details from automatic notifications", () => {
    const text = "Add a contact form. Do not send any emails.";
    expect(factFor(text, "contact")).toMatchObject({ status: "Confirmed" });
    expect(factFor(text, "notifications")).toMatchObject({ status: "Excluded" });
  });

  it("does not treat an offline payment as online payment", () => {
    const text = "Payment is taken at the counter.";
    expect(factFor(text, "paymentMethod")).toMatchObject({ status: "Confirmed" });
    expect(factFor(text, "onlinePayment")).toMatchObject({
      status: "Excluded",
      value: "No online payment",
    });
  });

  it("separates assets from written copy", () => {
    const text = "We will send the photos and you write the copy.";
    expect(factFor(text, "content")).toMatchObject({
      status: "Confirmed",
      value: "Client supplies the photos",
    });
    expect(factFor(text, "writtenContent")).toMatchObject({
      status: "Confirmed",
      value: "Freelancer writes the copy",
    });
  });

  it("keeps both dates when they have different jobs", () => {
    const text = "Launch by 20 January and review on 10 March.";
    expect(factFor(text, "launch")).toMatchObject({ status: "Confirmed", value: "Launch by 20 January" });
    expect(factFor(text, "reviewDate")).toMatchObject({ status: "Confirmed", value: "Review by 10 March" });
  });

  it("flags a second launch date instead of dropping it", () => {
    const text = "Launch by 20 January. Launch by 5 March.";
    expect(factFor(text, "launch")).toMatchObject({ status: "Confirmed" });
    const alternative = factFor(text, "launchAlternative");
    expect(alternative).toMatchObject({ status: "Unclear" });
    expect(alternative?.reason.length).toBeGreaterThan(10);
  });

  it("keeps a content admin separate from updates and maintenance", () => {
    const text = "We want a CMS so we can edit content. We also need a monthly update service.";
    expect(factFor(text, "admin")).toMatchObject({ status: "Confirmed" });
    expect(factFor(text, "updates")).toMatchObject({ status: "Confirmed" });
    expect(factFor(text, "maintenance")).toMatchObject({ status: "Missing" });
  });
});

describe("reply reconciliation", () => {
  it("does not reopen a manual exclusion and reports the conflict", () => {
    const result = readReplyDetails(
      "We also need online ordering.",
      [],
      {
        facts: [
          {
            key: "ordering",
            status: "Excluded",
            value: "No online ordering",
            quote: "No ordering.",
          },
        ],
        exclusions: [{ key: "ordering", title: "Ordering flow" }],
      },
    );
    expect(result.scopeChanges).toEqual([]);
    expect(result.openItems[0]).toMatchObject({ kind: "exclusion_conflict", key: "ordering" });
  });

  it("allows a client exclusion to be reopened when it is not a manual exclusion", () => {
    const result = readReplyDetails("We now want online payment too.", [], {
      facts: [
        {
          key: "onlinePayment",
          status: "Excluded",
          value: "No online payment",
          quote: "We don't need online payment.",
        },
      ],
    });
    const change = result.scopeChanges.find((item) => item.key === "onlinePayment");
    expect(change).toMatchObject({ after: { status: "Confirmed" } });
    expect(result.openItems.some((item) => item.kind === "exclusion_conflict")).toBe(false);
  });

  it("keeps the prior quote and the conflict warnings", () => {
    const result = readReplyDetails(
      "We don't need online payment.",
      [{ decisionKey: "payment", status: "Confirmed", value: "Online payment" }],
      {
        facts: [
          {
            key: "onlinePayment",
            status: "Confirmed",
            value: "Online payment",
            quote: "We need online payment.",
          },
        ],
      },
    );
    const change = result.scopeChanges.find((item) => item.key === "onlinePayment");
    expect(change?.conflict).toBe(true);
    expect(change?.previousQuote).toBe("We need online payment.");
    expect(change?.warnings.join(" ")).toContain("conflicts");
  });

  it("lists remaining open and missing decisions", () => {
    const result = readReplyDetails("Launch by 20 January.", [], {
      facts: [
        { key: "privacy", status: "Missing", value: "Not decided" },
        { key: "hosting", status: "Unclear", value: "Hosting, still undecided" },
        { key: "launch", status: "Unclear", value: "A launch date" },
      ],
    });
    const kinds = result.openItems.map((item) => item.kind);
    expect(kinds).toEqual(expect.arrayContaining(["missing", "open"]));
  });

  it("treats a bare thanks as no change", () => {
    expect(isBareAffirmation("Thanks!")).toBe(true);
    expect(isBareAffirmation("Many thanks")).toBe(true);
    const result = readReplyDetails("Thanks!", [
      { decisionKey: "booking", status: "Unclear", value: "A booking flow" },
    ]);
    expect(result.proposals).toEqual([]);
    expect(result.scopeChanges).toEqual([]);
  });

  it("classifies additions, removals and modifications", () => {
    const reply = "Send automatic email notifications. We don't need online payment. Launch by 20 January.";
    const result = readReplyDetails(reply, [], {
      facts: [
        { key: "launch", status: "Unclear", value: "An unclear launch date", quote: "Launch soon." },
        { key: "onlinePayment", status: "Confirmed", value: "Online payment", quote: "We need online payment." },
      ],
    });
    const notifications = result.scopeChanges.find((item) => item.key === "notifications");
    const payment = result.scopeChanges.find((item) => item.key === "onlinePayment");
    const launch = result.scopeChanges.find((item) => item.key === "launch");
    expect(notifications?.kind).toBe("addition");
    expect(payment?.kind).toBe("removal");
    expect(launch?.kind).toBe("modification");
  });

  it("marks a reply that reopens an exclusion as a contradiction", () => {
    const result = readReplyDetails("We do need online payment now.", [], {
      facts: [
        {
          key: "onlinePayment",
          status: "Excluded",
          value: "No online payment",
          quote: "We don't need online payment.",
        },
      ],
    });
    const change = result.scopeChanges.find((item) => item.key === "onlinePayment");
    expect(change?.kind).toBe("contradiction");
    expect(change?.quote).toBe("We do need online payment now.");
  });

  it("keeps a deferral open instead of settling it", () => {
    const reply = "We'll decide the booking flow later.";
    const result = readReplyDetails(reply, [], {
      facts: [{ key: "booking", status: "Missing", value: "Not decided" }],
    });
    const change = result.scopeChanges.find((item) => item.key === "booking");
    expect(change?.kind).toBe("deferral");
    expect(change?.after.status).toBe("Deferred");
    expect(reply.slice(change?.start ?? 0, change?.end ?? 0)).toBe(change?.quote);
  });
});
