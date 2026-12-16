import { analyseIntoProject, readReplyIntoProject } from "./flows";
import type { ScopeStore } from "./storeTypes";

export interface FlowDeps {
  set: (partial: Partial<ScopeStore>) => void;
  get: () => ScopeStore;
  persistProject: () => Promise<void>;
}

export async function runAnalyse({ set, get, persistProject }: FlowDeps): Promise<void> {
  const state = get();
  const text = state.draftRequest.trim();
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
    const { project, notice } = await analyseIntoProject(text, state.displayName);
    set({
      analysing: false,
      project,
      stage: "label",
      history: [],
      future: [],
      notice,
      error: "",
      dismissedSuggestions: [],
    });
    await persistProject();
  } catch (error) {
    set({
      analysing: false,
      error: error instanceof Error ? error.message : "The check failed. Your text is kept.",
    });
  }
}

export async function runReadReply({ set, get, persistProject }: FlowDeps): Promise<void> {
  const state = get();
  const reply = state.draftReply.trim();
  const project = state.project;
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
    const result = await readReplyIntoProject(project, reply, state.displayName);
    set({
      reading: false,
      project: result.project,
      draftReply: "",
      notice: result.notice,
    });
    await persistProject();
  } catch (error) {
    set({
      reading: false,
      error: error instanceof Error ? error.message : "The reply could not be read. Your text is kept.",
    });
  }
}
