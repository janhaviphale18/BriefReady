import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { getProject, saveProject } from "../storage/repository";
import { dexieStateStorage } from "../storage/stateStorage";
import { DISPLAY_NAME_KEY } from "../storage/keys";
import { freezeBaseline } from "./baseline";
import { applyProposal } from "./changes";
import { normalizeDisplayName, readStoredDisplayName } from "./displayName";
import { analyseIntoProject, readReplyIntoProject, refreshEvidenceInProject } from "./flows";
import { approveNode, setNodeStatus, updateNode } from "./graphMutations";
import type { Project } from "./model";
import { nowIso } from "./project";
import { applyVariant } from "./simulate";
import { stageReady } from "./stages";
import { initialState, type ScopeStore } from "./storeTypes";

export const useScopeStore = create<ScopeStore>()(
  persist(
    (set, get) => {
      function commit(project: Project, notice: string, error = "") {
        const state = get();
        const history = state.project ? [...state.history, state.project].slice(-12) : state.history;
        set({ project, history, notice, error });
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
        analyse: async () => {
          const text = get().draftRequest.trim();
          if (text.length < 20) {
            set({ error: "Add at least 20 characters so there is something to check." });
            return;
          }
          if (text.length > 20000) {
            set({ error: "Keep the request under 20000 characters. Split a longer thread into rounds." });
            return;
          }
          set({ analysing: true, error: "", notice: "" });
          try {
            const { project, notice } = await analyseIntoProject(text, get().displayName);
            set({
              analysing: false,
              project,
              stage: "label",
              history: [],
              notice,
              error: "",
              dismissedSuggestions: [],
            });
            await get().persistProject();
          } catch (error) {
            set({
              analysing: false,
              error: error instanceof Error ? error.message : "The check failed. Your text is kept.",
            });
          }
        },
        readClientReply: async () => {
          const reply = get().draftReply.trim();
          const project = get().project;
          if (!reply) {
            set({ error: "Paste the client reply first." });
            return;
          }
          if (!project) {
            set({ error: "Paste and check a request before reading a reply." });
            return;
          }
          if (project.proposals.some((proposal) => proposal.status === "pending")) {
            set({ error: "Decide the pending changes first." });
            return;
          }
          set({ reading: true, error: "", notice: "" });
          try {
            const result = await readReplyIntoProject(project, reply, get().displayName);
            set({
              reading: false,
              project: result.project,
              draftReply: "",
              notice: result.notice,
            });
            await get().persistProject();
          } catch (error) {
            set({
              reading: false,
              error: error instanceof Error ? error.message : "The reply could not be read. Your text is kept.",
            });
          }
        },
        decideProposal: (id, decision) => {
          const project = get().project;
          if (!project) return;
          const result = applyProposal(project, id, get().displayName, decision, nowIso());
          commitResult(result, `Change ${decision}.`);
        },
        choosePlan: (decisionId, tag) => {
          const project = get().project;
          if (!project) return;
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
          set({ project, stage: "graph", history: [], error: "", notice: "Project opened." });
        },
        replaceProject: (project) => {
          set({
            project,
            stage: "graph",
            draftRequest: project.messages.find((message) => message.kind === "request")?.text ?? get().draftRequest,
            history: [],
            error: "",
            notice: `Imported ${project.name}.`,
          });
          void get().persistProject();
        },
        newProject: () => set({ ...initialState, displayName: get().displayName }),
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
          const state = get();
          const previous = state.history[state.history.length - 1];
          if (!previous) {
            set({ notice: "There is no change to undo." });
            return;
          }
          set({ project: previous, history: state.history.slice(0, -1), notice: "Last change undone." });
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
