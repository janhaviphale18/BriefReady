import { simulateDecision } from "../api";
import { saveProject } from "../storage/repository";
import { sampleByKey, samples } from "../samples";
import { analyseIntoProject, readReplyIntoProject } from "./flows";
import type { ScopeStore } from "./storeTypes";
import { buildSimulateContext, simulationScenario, simulationSourceLabel } from "./aiSimulate";
import { nowIso } from "./project";

export interface FlowDeps {
  set: (partial: Partial<ScopeStore>) => void;
  get: () => ScopeStore;
  persistProject: () => Promise<void>;
}

export async function persistCurrentProject({
  set,
  get,
}: Pick<FlowDeps, "set" | "get">): Promise<void> {
  const project = get().project;
  if (!project) return;
  set({ saving: true });
  try {
    await saveProject(project);
    set({ saving: false });
  } catch {
    set({ saving: false, error: "The project could not be saved to this browser." });
  }
}

export async function runGuidedExample({
  set,
  get,
}: Pick<FlowDeps, "set" | "get">): Promise<void> {
  const sample = sampleByKey("bakery") ?? samples[0];
  set({ draftRequest: sample?.text ?? "", error: "", notice: "" });
  await get().analyse();
  if (get().project) {
    set({
      notice:
        "Guided example ready. Work left to right: Label, Graph, Simulate, Reply, Baseline, then Drift. Undo and redo stay available in the header.",
    });
  }
}

export async function runAnalyse({ set, get, persistProject }: FlowDeps): Promise<void> {
  const state = get();
  const text = state.draftRequest.trim();
  if (text.length < 20) {
    set({ error: "Add at least 20 characters so there is something to check." });
    return;
  }
  if (text.length > 20000) {
    set({ error: "Keep the request under 20000 characters. Split a longer thread into shorter requests." });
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
      simulation: null,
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

export async function runSimulate({ set, get }: FlowDeps, decisionId: string): Promise<void> {
  const project = get().project;
  if (!project) return;
  const context = buildSimulateContext(project, decisionId);
  if (!context) {
    set({ simulation: null });
    return;
  }
  set({ simulating: true, simulation: null });
  try {
    const response = await simulateDecision(context);
    const current = get().project;
    const recorded = current?.scenarios.some(
      (item) => item.decisionId === decisionId && (item.status === "chosen_a" || item.status === "chosen_b"),
    );
    if (recorded) {
      set({ simulating: false });
      return;
    }
    const scenario = simulationScenario(current ?? project, decisionId, response, nowIso());
    set({
      simulating: false,
      simulation: {
        decisionId,
        scenario,
        source: scenario ? "ai" : "template",
        sourceLabel: simulationSourceLabel(response),
        notice: response.notice,
      },
    });
  } catch {
    const latest = get().project;
    const recorded = latest?.scenarios.some(
      (item) => item.decisionId === decisionId && (item.status === "chosen_a" || item.status === "chosen_b"),
    );
    if (recorded) {
      set({ simulating: false });
      return;
    }
    set({
      simulating: false,
      simulation: {
        decisionId,
        scenario: null,
        source: "template",
        sourceLabel: "From templates",
        notice: "AI plans were unavailable, so the template plans are shown.",
      },
    });
  }
}
