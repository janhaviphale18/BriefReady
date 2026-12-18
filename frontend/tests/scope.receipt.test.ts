import { describe, expect, it, vi } from "vitest";
import { receiptMarkdown } from "@/lib/scope/baseline";
import { nodeId } from "@/lib/scope/ids";
import { setNodeStatus } from "@/lib/scope/graphMutations";
import { useScopeStore } from "@/lib/scope/store";
import { at, factProject } from "./factFixtures";

describe("receipt separates agreed scope from other states", () => {
  it("lists only approved decisions as agreed and labels stated ones separately", () => {
    const project = factProject();
    const approved = {
      ...project,
      nodes: project.nodes.map((node) =>
        node.id === nodeId("decision", "contact") ? { ...node, status: "approved" as const } : node,
      ),
    };
    const receipt = receiptMarkdown(approved, null);
    expect(receipt).toContain("## Agreed scope");
    expect(receipt).toContain("**Contact route**");
    expect(receipt).toContain("## Stated by the client, not approved");
    expect(receipt).toContain("## Template suggestions, not client requests");
    expect(receipt).toContain("## Excluded");
  });
});

describe("suggestion dismissal", () => {
  it("remembers dismissed template suggestions in the store", () => {
    const id = "suggestion-1";
    useScopeStore.getState().dismissSuggestion(id);
    expect(useScopeStore.getState().dismissedSuggestions).toContain(id);
    useScopeStore.getState().dismissSuggestion(id);
    expect(useScopeStore.getState().dismissedSuggestions.filter((item) => item === id)).toHaveLength(1);
  });
});

describe("reply context", () => {
  it("sends the full scope context with a reply", async () => {
    const fetchMock = vi.fn(async () =>
      new Response(
        JSON.stringify({
          engine: "rules",
          provider: "rules",
          attempts: 0,
          saved: false,
          proposals: [],
          facts: [],
          scopeChanges: [],
          openItems: [],
          notice: "",
          readAt: at,
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);
    const base = factProject();
    const withManual = {
      ...base,
      ...setNodeStatus(base, nodeId("decision", "pages"), "excluded", at, "Marked excluded by Asha.").graph,
    };
    const { readReplyIntoProject } = await import("@/lib/scope/flows");
    await readReplyIntoProject(withManual, "We need a gallery page.", "Asha");
    const body = JSON.parse(String((fetchMock.mock.calls[0] as unknown as [string, { body: string }])[1].body));
    const excludedKeys = body.context.exclusions.map((item: { key: string }) => item.key);
    expect(excludedKeys).toContain("pages");
    expect(excludedKeys).not.toContain("onlinePayment");
    expect(body.context.facts.length).toBeGreaterThan(0);
    expect(body.context.messages[0].role).toBe("request");
    expect(body.requirements.length).toBeLessThanOrEqual(13);
    for (const requirement of body.requirements) {
      expect([
        "booking",
        "ordering",
        "payment",
        "pages",
        "launch",
        "finishLine",
        "content",
        "accounts",
        "notifications",
        "cancellation",
        "style",
        "hosting",
        "updates",
      ]).toContain(requirement.decisionKey);
    }
    vi.unstubAllGlobals();
  });
});
