import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { samples } from "../samples";
import { getProject, saveProject } from "../storage/repository";
import { dexieStateStorage } from "../storage/stateStorage";
import { DISPLAY_NAME_KEY } from "../storage/keys";
import { freezeBaseline } from "./baseline";
import { applyProposal } from "./changes";
import { normalizeDisplayName, readStoredDisplayName } from "./displayName";
import { refreshEvidenceInProject } from "./flows";
import { approveNode, setNodeStatus, updateNode } from "./graphMutations";
import type { Project } from "./model";
import { nowIso } from "./project";
import { applySimulatedPlan } from "./aiApply";
import { applyVariant } from "./simulate";
import { stageReady } from "./stages";
import { runAnalyse, runReadReply, runSimulate } from "./storeFlows";
import { pushHistory, redoState, undoState } from "./storeHistory";
import { initialState, type ScopeStore } from "./storeTypes";

export const useScopeStore = create<ScopeStore>()(
  persist(
    (set, get) => {
      function commit(project: Project, notice: string, error = "") {
        set({ project, history: pushHistory(get()), future: [], notice, error });
      }

      function commitResult(result: { project: Project; error: string | null }, notice: string) {
        if (result.error) {
          set({ error: result.error });
          return;
        }
        commit(result.project, notice);
        void get().persistProject();
      }

      return {
        ...initialState,
        displayName: readStoredDisplayName(),
        setHydrated: (value) => set({ hydrated: value }),
        setStage: (stage) => {
          const readiness = stageReady(get().project, stage);
          if (!readiness.ok) {
            set({ error: readiness.reason });
            return;
          }
          set({ stage, error: "", notice: "" });
        },
        setDraftRequest: (value) => set({ draftRequest: value, error: "" }),
        setDraftReply: (value) => set({ draftReply: value, error: "" }),
        dismissSuggestion: (id) =>
          set((state) => ({
            dismissedSuggestions: state.dismissedSuggestions.includes(id)
              ? state.dismissedSuggestions
              : [...state.dismissedSuggestions, id],
          })),
        setDisplayName: (value) => {
          const cleaned = normalizeDisplayName(value);
          try {
            if (typeof localStorage !== "undefined") localStorage.setItem(DISPLAY_NAME_KEY, cleaned);
          } catch {
            set({ notice: "The display name could not be stored in this browser." });
          }
          set({ displayName: cleaned });
        },
        analyse: () => runAnalyse({ set, get, persistProject: () => get().persistProject() }),
        readClientReply: () => runReadReply({ set, get, persistProject: () => get().persistProject() }),
        simulate: (decisionId) => runSimulate({ set, get, persistProject: () => get().persistProject() }, decisionId),
        decideProposal: (id, decision, patch) => {
          const project = get().project;
          if (!project) return;
          const at = nowIso();
          const result = applyProposal(project, id, get().displayName, decision, at, patch);
          if (result.error) {
            set({ error: result.error });
            return;
          }
          let next = result.project;
          const edited = Boolean(patch?.after?.trim());
          let notice =
            decision === "accepted"
              ? edited
                ? "Change edited and accepted."
                : "Change accepted."
              : decision === "clarification_requested"
                ? "Clarification requested."
                : `Change ${decision}.`;
          if (decision === "accepted" && get().stage === "drift" && next.baselines.length > 0) {
            const frozen = freezeBaseline(
              next,
              get().displayName,
              edited ? "Edited client change accepted after baseline." : "Client change accepted after baseline.",
              nowIso(),
            );
            next = frozen.project;
            notice = `${notice} Baseline v${frozen.baseline.version} frozen; v${frozen.baseline.parentVersion} kept.`;
          }
          commit(next, notice);
          void get().persistProject();
        },
        choosePlan: (decisionId, tag) => {
          const project = get().project;
          if (!project) return;
          const simulation = get().simulation;
          if (simulation?.decisionId === decisionId && simulation.scenario && simulation.source === "ai") {
            const plan = tag === "a" ? simulation.scenario.planA : simulation.scenario.planB;
            const result = applySimulatedPlan(
              project,
              decisionId,
              tag,
              plan,
              get().displayName,
              nowIso(),
              simulation.scenario,
            );
            commitResult(result, `Plan ${tag.toUpperCase()} recorded. Its deliverables are proposed, not approved.`);
            return;
          }
          const result = applyVariant(project, decisionId, tag, get().displayName, nowIso());
          commitResult(result, `Plan ${tag.toUpperCase()} recorded. Its deliverables are proposed, not approved.`);
        },
        freeze: (note) => {
          const project = get().project;
          if (!project) return;
          const at = nowIso();
          const { project: frozen, baseline } = freezeBaseline(project, get().displayName, note, at);
          commit(frozen, `Baseline v${baseline.version} frozen by ${get().displayName}.`);
          void get().persistProject();
        },
        openProject: async (id) => {
          const project = await getProject(id);
          if (!project) {
            set({ error: "That project is no longer in this browser." });
            return;
          }
          set({ project, stage: "graph", history: [], future: [], error: "", notice: "Project opened.", simulation: null });
        },
        replaceProject: (project) => {
          set({
            project,
            stage: "graph",
            draftRequest: project.messages.find((message) => message.kind === "request")?.text ?? get().draftRequest,
            history: [],
            future: [],
            error: "",
            notice: `Imported ${project.name}.`,
            simulation: null,
          });
          void get().persistProject();
        },
        newProject: () => set({ ...initialState, displayName: get().displayName }),
        startJudgeTour: async () => {
          set({ draftRequest: samples[0]?.text ?? "", error: "", notice: "" });
          await get().analyse();
          if (get().project) {
            set({
              notice:
                "Judge tour ready. Work left to right: Label, Graph, Simulate, Reply, Baseline, then Drift. Undo and redo stay available in the header.",
            });
          }
        },
        approve: (id) => {
          const project = get().project;
          if (!project) return;
          const at = nowIso();
          const result = approveNode(project, id, get().displayName, at, "");
          commitResult(
            { project: { ...project, ...result.graph, updatedAt: at }, error: result.error },
            `Approved. Recorded for ${get().displayName}.`,
          );
        },
        setStatus: (id, status) => {
          const project = get().project;
          if (!project) return;
          const at = nowIso();
          const result = setNodeStatus(project, id, status, at, `Marked ${status} by ${get().displayName}.`);
          commitResult(
            { project: { ...project, ...result.graph, updatedAt: at }, error: result.error },
            `Moved to ${status}.`,
          );
        },
        editNode: (id, patch) => {
          const project = get().project;
          if (!project) return;
          const at = nowIso();
          const graph = updateNode(project, id, patch, at, `Edited by ${get().displayName}.`);
          commit({ ...project, ...graph, updatedAt: at }, "Node updated.");
          void get().persistProject();
        },
        refreshEvidence: (id) => {
          const project = get().project;
          if (!project) return;
          const result = refreshEvidenceInProject(project, id);
          if ("error" in result) {
            set({ error: result.error });
            return;
          }
          commit(result.project, result.message);
          void get().persistProject();
        },
        undo: () => {
          const previous = undoState(get());
          if (!previous) {
            set({ notice: "There is no change to undo." });
            return;
          }
          set({ ...previous, notice: "Last change undone." });
          void get().persistProject();
        },
        redo: () => {
          const next = redoState(get());
          if (!next) {
            set({ notice: "There is no change to redo." });
            return;
          }
          set({ ...next, notice: "Last change restored." });
          void get().persistProject();
        },
        persistProject: async () => {
          const project = get().project;
          if (!project) return;
          set({ saving: true });
          try {
            await saveProject(project);
            set({ saving: false });
          } catch {
            set({ saving: false, error: "The project could not be saved to this browser." });
          }
        },
        clearError: () => set({ error: "" }),
        clearNotice: () => set({ notice: "" }),
      };
    },
    {
      name: "briefready-scope-v1",
      storage: createJSONStorage(() => dexieStateStorage),
      partialize: (state) => ({
        stage: state.stage,
        project: state.project,
        draftRequest: state.draftRequest,
        draftReply: state.draftReply,
        displayName: state.displayName,
        dismissedSuggestions: state.dismissedSuggestions,
      }),
      onRehydrateStorage: () => (state) => {
        state?.setHydrated(true);
      },
    },
  ),
);
