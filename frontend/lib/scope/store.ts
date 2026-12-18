import { create } from "zustand";
import { persist } from "zustand/middleware";
import { getProject } from "../storage/repository";
import { DISPLAY_NAME_KEY } from "../storage/keys";
import { baselineReadiness, freezeBaseline } from "./baseline";
import { applyProposal } from "./changes";
import { normalizeDisplayName, readStoredDisplayName } from "./displayName";
import { refreshEvidenceInProject } from "./flows";
import { approveNode, setNodeStatus, updateNode } from "./graphMutations";
import type { Project } from "./model";
import { choosePlanIntoProject } from "./planChoice";
import { nowIso } from "./project";
import { buildScenario } from "./scenarios";
import { stageReady } from "./stages";
import {
  persistCurrentProject,
  runAnalyse,
  runGuidedExample,
  runReadChange,
  runReadReply,
  runSimulate,
} from "./storeFlows";
import { pushHistory, redoState, undoState } from "./storeHistory";
import { scopePersistOptions } from "./storePersist";
import { initialState, type ScopeStore } from "./storeTypes";

export const useScopeStore = create<ScopeStore>()(
  persist(
    (set, get) => {
      function commit(project: Project, notice: string, error = "") {
        set({ project, history: pushHistory(get()), future: [], notice, error });
      }

      function commitGraph(result: { graph: Project; error: string | null }, at: string, notice: string) {
        const project = get().project;
        if (!project) return;
        if (result.error) {
          set({ error: result.error });
          return;
        }
        const next = {
          ...project,
          nodes: result.graph.nodes,
          edges: result.graph.edges,
          updatedAt: at,
        };
        commit(next, notice);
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
        setDraftChange: (value) => set({ draftChange: value, error: "" }),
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
        readClientChange: () => runReadChange({ set, get, persistProject: () => get().persistProject() }),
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
          const edited = Boolean(patch?.after?.trim());
          const reapproved = Boolean(patch?.reapprove);
          const notice =
            decision === "accepted"
              ? reapproved
                ? "Change accepted and re-approved. Prior approval history kept."
                : edited
                  ? "Change edited and accepted."
                  : "Change accepted."
              : decision === "clarification_requested"
                ? "Clarification requested."
                : `Change ${decision}.`;
          commit(result.project, notice);
          void get().persistProject();
        },
        choosePlan: (decisionId, tag) => {
          const project = get().project;
          if (!project) return;
          const at = nowIso();
          const simulation = get().simulation;
          const scenario =
            simulation?.decisionId === decisionId && simulation.scenario
              ? simulation.scenario
              : buildScenario(project, decisionId, at);
          if (!scenario) {
            set({ error: "There is no comparison for that claim." });
            return;
          }
          const result = choosePlanIntoProject(project, decisionId, tag, scenario, get().displayName, at);
          if (result.error) {
            set({ error: result.error });
            return;
          }
          commit(result.project, result.notice);
          void get().persistProject();
        },
        freeze: (note) => {
          const project = get().project;
          if (!project) return;
          const readiness = baselineReadiness(project);
          if (!readiness.ok) {
            set({ error: readiness.reason });
            return;
          }
          const at = nowIso();
          const { project: frozen, baseline } = freezeBaseline(project, get().displayName, note, at);
          const warning = readiness.warnings.length > 0 ? " Review the warnings shown beside the receipt." : "";
          commit(frozen, `Baseline v${baseline.version} frozen by ${get().displayName}.${warning}`);
          void get().persistProject();
        },
        openProject: async (id) => {
          const project = await getProject(id);
          if (!project) {
            set({ error: "That project is no longer in this browser." });
            return;
          }
          set({
            project,
            stage: project.nodes.length > 0 ? "graph" : "paste",
            history: [],
            future: [],
            error: "",
            notice: "Project opened.",
            simulation: null,
          });
        },
        replaceProject: (project) => {
          set({
            project,
            stage: project.nodes.length > 0 ? "graph" : "paste",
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
        startGuidedExample: () => runGuidedExample({ set, get }),
        approve: (id) => {
          const project = get().project;
          if (!project) return;
          const at = nowIso();
          const result = approveNode(project, id, get().displayName, at, "");
          commitGraph(
            { graph: { ...project, ...result.graph }, error: result.error },
            at,
            `Confirmed. Recorded for ${get().displayName}.`,
          );
        },
        setStatus: (id, status) => {
          const project = get().project;
          if (!project) return;
          const at = nowIso();
          const result = setNodeStatus(project, id, status, at, `Marked ${status} by ${get().displayName}.`);
          commitGraph(
            { graph: { ...project, ...result.graph }, error: result.error },
            at,
            `Moved to ${status}.`,
          );
        },
        editNode: (id, patch) => {
          const project = get().project;
          if (!project) return;
          const at = nowIso();
          const result = updateNode(project, id, patch, at, `Edited by ${get().displayName}.`);
          commitGraph(
            { graph: { ...project, ...result.graph }, error: result.error },
            at,
            "Item updated. Confirm it again if the change was approved.",
          );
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
        persistProject: () => persistCurrentProject({ set, get }),
        clearError: () => set({ error: "" }),
        clearNotice: () => set({ notice: "" }),
      };
    },
    scopePersistOptions,
  ),
);
