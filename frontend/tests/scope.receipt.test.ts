import { describe, expect, it, vi } from "vitest";
import { approveNode } from "@/lib/scope/graphMutations";
import { nodeId } from "@/lib/scope/ids";
import { scopeCounts } from "@/lib/scope/counts";
import { receiptMarkdown } from "@/lib/scope/receipt";
import { useScopeStore } from "@/lib/scope/store";
import { scopeAt } from "./fixtures";
import { makeProject } from "./scopeFixtures";

describe("receipt separates agreed scope from other states", () => {
  it("lists only approved decisions as agreed and labels every other section separately", () => {
    const base = makeProject();
    const graph = approveNode(base, nodeId("decision", "content"), "Asha", scopeAt, "").graph;
    const project = { ...base, ...graph };
    const receipt = receiptMarkdown(project, null);
    expect(receipt).toContain("## Agreed scope (confirmed by you)");
    expect(receipt).toContain("**Content supplied by client**");
    expect(receipt).toContain("## Stated by the client, not approved yet");
    expect(receipt).toContain("## Excluded");
    expect(receipt).toContain("## Open decisions");
    expect(receipt).toContain("Confirmed by you");
    expect(receipt).toContain("Quote found");
  });

  it("never lists template suggestions as scope nodes or counts", () => {
    const project = makeProject();
    const receipt = receiptMarkdown(project, null);
    expect(receipt).toContain(` ${scopeCounts(project).suggestions} template suggestions kept outside the graph, counts and receipt scope.`);
  });
});

describe("suggestion dismissal", () => {
  it("remembers dismissed template suggestions in the store once", () => {
    const id = "suggestion-1";
    useScopeStore.setState({ dismissedSuggestions: [] });
    useScopeStore.getState().dismissSuggestion(id);
    expect(useScopeStore.getState().dismissedSuggestions).toContain(id);
    useScopeStore.getState().dismissSuggestion(id);
    expect(useScopeStore.getState().dismissedSuggestions.filter((item) => item === id)).toHaveLength(1);
  });
});

describe("reply context", () => {
  it("sends graph nodes with their ids and categories and keeps exclusions out of simulate", async () => {
    const fetchMock = vi.fn(async () =>
      new Response(
        JSON.stringify({
          engine: "rules",
          provider: "rules",
          attempts: 0,
          saved: false,
          patches: [],
          notice: "",
          readAt: scopeAt,
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);
    try {
      const project = makeProject();
      const { readReplyIntoProject } = await import("@/lib/scope/flows");
      await readReplyIntoProject(project, "Customers must choose a time slot.", "Asha");
      const call = fetchMock.mock.calls[0] as unknown as [string, { body: string }];
      const body = JSON.parse(call[1].body);
      expect(call[0]).toBe("/api/reply");
      expect(body.nodes.length).toBe(project.nodes.length);
      expect(body.nodes[0]).toHaveProperty("id");
      expect(body.nodes.some((node: { category: string | null }) => node.category === "payment")).toBe(true);
      expect(body.messages.some((message: { role: string }) => message.role === "request")).toBe(true);
      expect(body.reply).toBe("Customers must choose a time slot.");
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
