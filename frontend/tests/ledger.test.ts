import { describe, expect, it } from "vitest";
import { analysisEntry, createId, editEntry, ledgerCounts, proposalEntry, replyEntry, verdictEntry } from "@/lib/ledger";
import { proposal, requirement } from "./fixtures";

describe("ledger entries", () => {
  it("creates stable ids", () => {
    expect(createId()).not.toBe(createId());
  });

  it("summarises an analysis with settled and open counts", () => {
    const entry = analysisEntry(
      [requirement("booking", "Unclear", "Enquiry or live slots"), requirement("content", "Confirmed", "Client supplies the menu")],
      "2026-12-10T10:00:00.000Z",
      "rules",
      false,
    );

    expect(entry.kind).toBe("analysis");
    expect(entry.detail).toContain("1 settled, 1 open.");
    expect(entry.detail).toContain("Rule-based extraction.");
  });

  it("records a reply, proposal and verdict", () => {
    const item = proposal("booking");
    const reply = replyEntry("Customers must choose a time slot.", "2026-12-10T10:00:00.000Z", 1);
    const proposalLog = proposalEntry(item);
    const verdict = verdictEntry(item, "Approved", item.after, "2026-12-10T10:05:00.000Z");

    expect(reply.title).toBe("Client reply 1");
    expect(proposalLog.title).toBe("Booking flow: Unclear to Confirmed");
    expect(proposalLog.quote).toBe("Customers must choose a time slot.");
    expect(verdict.verdict).toBe("Approved");
    expect(verdict.detail).toBe("Unclear to Confirmed. Live slots");
  });

  it("records a rejection without changing the brief", () => {
    const item = proposal("payment", { conflict: true });
    const verdict = verdictEntry(item, "Rejected", item.after, "2026-12-10T10:05:00.000Z");

    expect(verdict.detail).toBe("Nothing changed. The proposal stays out of the brief.");
  });

  it("counts entries by kind", () => {
    const item = proposal("booking");
    expect(
      ledgerCounts([
        replyEntry("Yes", "2026-12-10T10:00:00.000Z", 1),
        proposalEntry(item),
        verdictEntry(item, "Approved", item.after, "2026-12-10T10:05:00.000Z"),
        editEntry("Edited Pages", "Five pages", "2026-12-10T10:06:00.000Z"),
      ]),
    ).toEqual({ replies: 1, proposals: 1, verdicts: 1 });
  });
});
