import fc from "fast-check";
import { describe, expect, it, vi } from "vitest";
import { applyVerification } from "@/lib/scope/build";
import { freezeBaseline, snapshotOf } from "@/lib/scope/baseline";
import { applyProposal, proposalFromPatch } from "@/lib/scope/changes";
import { approveNode } from "@/lib/scope/graphMutations";
import { hash64, messageId, nodeId } from "@/lib/scope/ids";
import { choosePlanIntoProject } from "@/lib/scope/planChoice";
import { locateQuote, verifiedEvidence } from "@/lib/scope/quote";
import { buildScenario } from "@/lib/scope/scenarios";
import { replyPatch } from "./fixtures";
import { makeProject, scopeAt } from "./scopeFixtures";

const word = fc.stringMatching(/^[A-Za-z0-9,.'-]{1,12}$/);
const sourceArbitrary = fc.array(word, { minLength: 1, maxLength: 30 }).map((words) => words.join(" "));

describe("content addressed ids", () => {
  it("is deterministic and changes with the key", () => {
    fc.assert(
      fc.property(fc.string(), fc.string(), (left, right) => {
        expect(hash64(left)).toBe(hash64(left));
        expect(nodeId("decision", left)).toBe(nodeId("decision", left));
        if (left.replace(/\s+/g, " ").trim() !== right.replace(/\s+/g, " ").trim()) {
          expect(nodeId("decision", left)).not.toBe(nodeId("decision", right));
        }
      }),
    );
  });

  it("normalises whitespace before hashing", () => {
    expect(nodeId("decision", "  a   b ")).toBe(nodeId("decision", "a b"));
  });
});

describe("quote location", () => {
  it("finds any whitespace collapsed slice and returns real offsets", () => {
    fc.assert(
      fc.property(sourceArbitrary, fc.nat(), fc.nat(), (source, startSeed, lengthSeed) => {
        const words = source.split(" ");
        const startIndex = startSeed % words.length;
        const take = 1 + (lengthSeed % Math.max(1, words.length - startIndex));
        const quote = words.slice(startIndex, startIndex + take).join(" ");
        const located = locateQuote(source, quote);
        expect(located).not.toBeNull();
        if (located) {
          expect(located.start).toBeGreaterThanOrEqual(0);
          expect(located.end).toBeGreaterThan(located.start);
          expect(located.end).toBeLessThanOrEqual(source.length);
        }
      }),
    );
  });

  it("builds verified evidence only when the quote exists", () => {
    const source = "We will provide the menu.";
    expect(verifiedEvidence("msg-1", source, "provide the menu")?.status).toBe("verified");
    expect(verifiedEvidence("msg-1", source, "we will not provide")?.status).toBe(undefined);
  });
});

describe("scope invariants", () => {
  it("never approves a node without an approval record", () => {
    const verdicts = fc.constantFrom("yes" as const, "partly" as const, "no" as const);
    fc.assert(
      fc.property(fc.array(verdicts, { minLength: 5, maxLength: 5 }), fc.boolean(), (supports, checked) => {
        const project = makeProject();
        const ids = ["content", "booking", "launch", "style", "payment"];
        const results = ids.map((id, index) => ({
          id,
          support: supports[index] ?? "yes",
          uncovered: "",
          reason: "Property check.",
        }));
        const verified = applyVerification(project, results, checked, scopeAt);
        for (const node of verified.nodes) {
          if (node.status === "approved") {
            expect(node.history.some((entry) => entry.action === "approved")).toBe(true);
          } else {
            expect(node.status).not.toBe("approved");
          }
        }
        expect(verified.nodes.filter((node) => node.status === "approved")).toHaveLength(0);
      }),
    );
  });

  it("only approves through approveNode with a recorded approval history", () => {
    fc.assert(
      fc.property(
        fc.constantFrom("content", "booking", "launch", "style", "payment"),
        (claimId) => {
          const project = makeProject();
          const result = approveNode(project, nodeId("decision", claimId), "Asha", scopeAt, "");
          if (result.error === null) {
            const approved = result.graph.nodes.find((node) => node.id === nodeId("decision", claimId));
            expect(approved?.status).toBe("approved");
            expect(approved?.history.at(-1)?.action).toBe("approved");
          } else {
            expect(result.graph.nodes.find((node) => node.id === nodeId("decision", claimId))?.status).not.toBe(
              "approved",
            );
          }
        },
      ),
    );
  });

  it("never changes status when a reply is a reconfirmation or no-change", async () => {
    const statuses = ["stated", "open", "approved", "excluded", "deferred", "proposed", "conflicted"] as const;
    for (const status of statuses) {
      const base = makeProject();
      const project = {
        ...base,
        nodes: base.nodes.map((node) =>
          node.id === nodeId("decision", "booking")
            ? {
                ...node,
                status,
                ...(status === "approved"
                  ? {
                      history: [
                        ...node.history,
                        { at: scopeAt, action: "approved" as const, note: "Property fixture", fromStatus: null, toStatus: "approved" as const },
                      ],
                    }
                  : {}),
              }
            : node,
        ),
      };
      const before = JSON.stringify(project.nodes);
      const fetchMock = vi.fn(async () =>
        new Response(
          JSON.stringify({
            engine: "rules",
            provider: "rules",
            attempts: 0,
            saved: false,
            patches: [
              replyPatch({
                kind: "reconfirmation",
                targetNodeId: nodeId("decision", "booking"),
                title: "Booking flow",
              }),
            ],
            notice: "",
            readAt: scopeAt,
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      );
      vi.stubGlobal("fetch", fetchMock);
      try {
        const { readReplyIntoProject } = await import("@/lib/scope/flows");
        const result = await readReplyIntoProject(project, "Yes, that is still right.", "Asha");
        expect(JSON.stringify(result.project.nodes)).toBe(before);
        expect(result.project.proposals).toHaveLength(0);
        expect(result.count).toBe(0);
        expect(result.notice).toContain("reconfirms");
      } finally {
        vi.unstubAllGlobals();
      }
    }
  });

  it("excluding one claim never changes any sibling in its category", () => {
    const reply = "We will not provide the menu.";
    const replyId = messageId("reply", reply, 0);
    fc.assert(
      fc.property(fc.constantFrom("content", "booking", "launch", "style"), (claimId) => {
        const base = makeProject();
        const project = {
          ...base,
          messages: [...base.messages, { id: replyId, kind: "reply" as const, text: reply, receivedAt: scopeAt, sampleKey: null }],
        };
        const targetId = nodeId("decision", claimId);
        const patch = replyPatch({
          kind: "removal",
          category: "content",
          title: "Claim excluded",
          targetNodeId: targetId,
          quote: reply,
          after: { status: "excluded", value: "Excluded by client", title: "Claim excluded", scope: "first_version" },
        });
        const proposal = proposalFromPatch(project, patch, replyId, 0);
        const result = applyProposal({ ...project, proposals: [proposal] }, proposal.id, "Asha", "accepted", scopeAt);
        expect(result.error).toBeNull();
        const target = result.project.nodes.find((node) => node.id === targetId);
        expect(target?.status).toBe("excluded");
        for (const node of project.nodes) {
          if (node.id === targetId) continue;
          expect(result.project.nodes.find((item) => item.id === node.id)).toEqual(node);
        }
      }),
    );
  });

  it("keeps every frozen baseline snapshot immutable", () => {
    fc.assert(
      fc.property(fc.string({ minLength: 1, maxLength: 40 }), (text) => {
        const base = makeProject();
        const approved = { ...base, ...approveNode(base, nodeId("decision", "content"), "Asha", scopeAt, "").graph };
        const { project: frozen, baseline } = freezeBaseline(approved, "Asha", "v1", scopeAt);
        const snapshotBefore = JSON.stringify(frozen.baselines[0]?.graph);
        expect(JSON.stringify(baseline.graph)).toBe(JSON.stringify(snapshotOf(approved)));
        const changed = {
          ...frozen,
          nodes: frozen.nodes.map((node) =>
            node.id === nodeId("decision", "style") ? { ...node, detail: text } : node,
          ),
          baselines: frozen.baselines,
        };
        expect(JSON.stringify(changed.baselines[0]?.graph)).toBe(snapshotBefore);
        expect(JSON.stringify(frozen.baselines[0]?.graph)).toBe(snapshotBefore);
      }),
    );
  });

  it("never mutates nodes or edges when a plan hypothesis is chosen", () => {
    fc.assert(
      fc.property(fc.constantFrom("a" as const, "b" as const), (tag) => {
        const project = makeProject();
        const decisionId = nodeId("decision", "booking");
        const scenario = buildScenario(project, decisionId, scopeAt)!;
        const nodesBefore = JSON.stringify(project.nodes);
        const edgesBefore = JSON.stringify(project.edges);
        const result = choosePlanIntoProject(project, decisionId, tag, scenario, "Asha", scopeAt);
        expect(result.error).toBeNull();
        expect(JSON.stringify(result.project.nodes)).toBe(nodesBefore);
        expect(JSON.stringify(result.project.edges)).toBe(edgesBefore);
        expect(result.project.proposals.filter((item) => item.status === "pending")).toHaveLength(1);
        expect(result.project.nodes.filter((node) => node.status === "approved")).toHaveLength(
          project.nodes.filter((node) => node.status === "approved").length,
        );
      }),
    );
  });
});
