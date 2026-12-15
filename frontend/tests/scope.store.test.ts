import { beforeEach, describe, expect, it } from "vitest";
import { nodeId } from "@/lib/scope/ids";
import { useScopeStore } from "@/lib/scope/store";
import { makeProject, scopeAt } from "./scopeFixtures";

function reset() {
  useScopeStore.setState({
    hydrated: true,
    stage: "label",
    project: makeProject(),
    draftRequest: "",
    draftReply: "",
    displayName: "Asha",
    analysing: false,
    reading: false,
    saving: false,
    error: "",
    notice: "",
    history: [],
  });
}

describe("scope store", () => {
  beforeEach(() => {
    localStorage.clear();
    reset();
  });

  it("records an approval with the local name and can undo it", () => {
    const contentId = nodeId("decision", "content");
    useScopeStore.getState().approve(contentId);
    const approved = useScopeStore.getState().project?.nodes.find((node) => node.id === contentId);
    expect(approved?.status).toBe("approved");
    expect(approved?.history.at(-1)?.note).toContain("Asha");
    expect(useScopeStore.getState().history).toHaveLength(1);
    useScopeStore.getState().undo();
    const restored = useScopeStore.getState().project?.nodes.find((node) => node.id === contentId);
    expect(restored?.status).toBe("stated");
  });

  it("blocks a stage that the project cannot support", () => {
    useScopeStore.getState().setStage("drift");
    expect(useScopeStore.getState().stage).toBe("label");
    expect(useScopeStore.getState().error).toContain("baseline");
    useScopeStore.getState().setStage("graph");
    expect(useScopeStore.getState().stage).toBe("graph");
    expect(useScopeStore.getState().error).toBe("");
  });

  it("opens an imported project and keeps its audit history", () => {
    const project = { ...makeProject(), name: "Imported bakery" };
    useScopeStore.getState().replaceProject(project);
    const state = useScopeStore.getState();
    expect(state.project?.name).toBe("Imported bakery");
    expect(state.stage).toBe("graph");
    expect(state.notice).toContain("Imported");
    expect(state.history).toEqual([]);
  });

  it("stores the display name locally and falls back to This browser", () => {
    useScopeStore.getState().setDisplayName("  Asha   Rao ");
    expect(useScopeStore.getState().displayName).toBe("Asha Rao");
    expect(localStorage.getItem("briefready-display-name")).toBe("Asha Rao");
    useScopeStore.getState().setDisplayName("");
    expect(useScopeStore.getState().displayName).toBe("This browser");
  });

  it("re-checks a migrated quote and updates its offsets", () => {
    const project = makeProject();
    const content = project.nodes.find((node) => node.decisionKey === "content");
    const migrated = {
      ...project,
      nodes: project.nodes.map((node) =>
        node.id === content?.id && node.evidence
          ? { ...node, evidence: { ...node.evidence, status: "unverified" as const, start: 0, end: 0 } }
          : node,
      ),
    };
    useScopeStore.setState({ project: migrated });
    useScopeStore.getState().refreshEvidence(content?.id ?? "");
    const updated = useScopeStore.getState().project?.nodes.find((node) => node.id === content?.id);
    expect(updated?.evidence?.status).toBe("verified");
    expect(updated?.evidence?.start).toBe(project.messages[0]?.text.indexOf("We will provide the menu."));
    expect(updated?.history.at(-1)?.action).toBe("evidence_added");
  });

  it("does not approve through the plain status setter", () => {
    useScopeStore.getState().setStatus(nodeId("decision", "booking"), "approved");
    expect(useScopeStore.getState().error).toContain("approveNode");
    expect(useScopeStore.getState().project?.nodes.find((node) => node.id === nodeId("decision", "booking"))?.status).toBe(
      "open",
    );
  });

  it("blocks a new reply while a change is pending", async () => {
    const project = {
      ...makeProject(),
      proposals: [
        {
          id: "change-1",
          projectId: "project-1",
          sourceMessageId: "msg-1",
          summary: "A change",
          changes: [
            {
              type: "modification" as const,
              quote: "soon",
              targetNodeIds: [nodeId("decision", "booking")],
              before: "Unclear",
              after: "Confirmed",
              proposedType: "decision" as const,
              proposedTitle: "Booking",
              proposedStatus: "stated" as const,
            },
          ],
          impact: {
            deliverables: [],
            dependencies: [],
            openDecisions: [],
            acceptance: [],
            questions: [],
            affectedNodeIds: [],
          },
          status: "pending" as const,
          createdAt: scopeAt,
          decidedAt: null,
          decidedBy: null,
          decisionNote: "",
        },
      ],
    };
    useScopeStore.setState({ project, draftReply: "Yes, live slots." });
    await useScopeStore.getState().readClientReply();
    expect(useScopeStore.getState().error).toContain("Decide the pending changes");
  });
});
