import { describe, expect, it } from "vitest";
import { convertLegacyBrief, migratedProjectId, parseLegacyLibrary, type LegacySavedBrief } from "@/lib/scope/legacy";
import { nodeId } from "@/lib/scope/ids";
import { projectSchema } from "@/lib/scope/model";

const request =
  "We will provide the menu. Customers should be able to book tables soon. Launch in March.";

function legacyBrief(): LegacySavedBrief {
  return {
    id: "brief-1",
    name: "Restaurant",
    createdAt: "2026-01-02T09:00:00.000Z",
    updatedAt: "2026-01-05T12:00:00.000Z",
    data: {
      request,
      requirements: [
        {
          id: "content",
          decisionKey: "content",
          title: "Content supplier",
          value: "Client supplies the menu",
          status: "Confirmed",
          quote: "We will provide the menu.",
          source: "request",
          reason: "A clear statement supports this.",
        },
        {
          id: "booking",
          decisionKey: "booking",
          title: "Booking flow",
          value: "A booking flow, enquiry or live slots",
          status: "Unclear",
          quote: "Customers should be able to book tables soon.",
          source: "request",
          reason: "\"soon\" leaves the outcome open.",
        },
        {
          id: "payment",
          decisionKey: "payment",
          title: "Online payment",
          value: "Not decided",
          status: "Missing",
          quote: "",
          source: "request",
          reason: "Not mentioned in the request.",
        },
      ],
      replyRounds: [
        {
          id: "round-1",
          text: "No online payment.",
          at: "2026-01-04T09:00:00.000Z",
          engine: "rules",
          notice: "One proposal.",
        },
      ],
      ledger: [
        {
          id: "ledger-1",
          kind: "verdict",
          at: "2026-01-04T10:00:00.000Z",
          title: "Approved Online payment",
          detail: "Client rules it out.",
          quote: "No online payment.",
        },
      ],
      analysisEngine: "rules",
    },
  };
}

describe("legacy conversion", () => {
  it("keeps every status instead of downgrading user-approved decisions", () => {
    const project = convertLegacyBrief(legacyBrief(), "Asha");
    expect(projectSchema.safeParse(project).success).toBe(true);
    const byKey = new Map(project.nodes.map((node) => [node.decisionKey, node]));
    expect(byKey.get("content")?.status).toBe("approved");
    expect(byKey.get("booking")?.status).toBe("open");
    expect(byKey.get("payment")?.status).toBe("open");
  });

  it("marks migrated quotes unverified and recomputes their offsets", () => {
    const project = convertLegacyBrief(legacyBrief(), "Asha");
    const content = project.nodes.find((node) => node.decisionKey === "content");
    expect(content?.evidence?.status).toBe("unverified");
    expect(content?.evidence?.start).toBe(request.indexOf("We will provide the menu."));
    expect(content?.evidence?.end).toBe(
      request.indexOf("We will provide the menu.") + "We will provide the menu.".length,
    );
    expect(content?.origin).toBe("client");
  });

  it("adds an approval record with the local actor for a Confirmed decision", () => {
    const project = convertLegacyBrief(legacyBrief(), "Asha");
    const content = project.nodes.find((node) => node.decisionKey === "content");
    const approval = content?.history.find((entry) => entry.action === "approved");
    expect(approval).toBeDefined();
    expect(approval?.at).toBe("2026-01-05T12:00:00.000Z");
    expect(approval?.note).toContain("Asha");
  });

  it("carries the audit trail into admissions", () => {
    const project = convertLegacyBrief(legacyBrief(), "Asha");
    expect(project.admissions.some((entry) => entry.kind === "verdict")).toBe(true);
    expect(project.admissions.some((entry) => entry.kind === "reply")).toBe(true);
    expect(project.messages.some((message) => message.kind === "request")).toBe(true);
  });

  it("derives a stable project id from the legacy brief id", () => {
    expect(migratedProjectId("brief-1")).toBe(migratedProjectId("brief-1"));
    expect(migratedProjectId("brief-1")).not.toBe(migratedProjectId("brief-2"));
    expect(convertLegacyBrief(legacyBrief()).id).toBe(migratedProjectId("brief-1"));
  });

  it("reads a persisted Round 2 library and ignores damaged input", () => {
    const raw = JSON.stringify({ state: { briefs: [legacyBrief()] }, version: 0 });
    expect(parseLegacyLibrary(raw)?.state.briefs.length).toBe(1);
    expect(parseLegacyLibrary("{not json")).toBeNull();
    expect(parseLegacyLibrary(JSON.stringify({ state: { briefs: [] }, version: 0 }))?.state.briefs.length).toBe(0);
  });

  it("links converted decisions through the template dependency graph", () => {
    const project = convertLegacyBrief(legacyBrief(), "Asha");
    expect(project.nodes.some((node) => node.id === nodeId("decision", "booking"))).toBe(true);
    expect(project.edges.length).toBeGreaterThan(0);
    const nodeIds = new Set(project.nodes.map((node) => node.id));
    for (const edge of project.edges) {
      expect(nodeIds.has(edge.from)).toBe(true);
      expect(nodeIds.has(edge.to)).toBe(true);
    }
  });
});
