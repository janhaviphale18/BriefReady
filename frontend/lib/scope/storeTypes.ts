import type { ProposalDecision } from "./changes";
import type { NodeStatus, Project, Scenario, ScopeNode } from "./model";
import type { Stage } from "./stages";

export interface SimulationState {
  decisionId: string;
  scenario: Scenario | null;
  source: "ai" | "template";
  sourceLabel: string;
  notice: string;
}

export interface ScopeStore {
  hydrated: boolean;
  stage: Stage;
  project: Project | null;
  draftRequest: string;
  draftReply: string;
  draftChange: string;
  displayName: string;
  dismissedSuggestions: string[];
  analysing: boolean;
  reading: boolean;
  simulating: boolean;
  saving: boolean;
  simulation: SimulationState | null;
  error: string;
  notice: string;
  history: Project[];
  future: Project[];
  setHydrated: (value: boolean) => void;
  setStage: (stage: Stage) => void;
  setDraftRequest: (value: string) => void;
  setDraftReply: (value: string) => void;
  setDraftChange: (value: string) => void;
  setDisplayName: (value: string) => void;
  dismissSuggestion: (id: string) => void;
  analyse: () => Promise<void>;
  readClientReply: () => Promise<void>;
  readClientChange: () => Promise<void>;
  simulate: (decisionId: string) => Promise<void>;
  decideProposal: (id: string, decision: ProposalDecision, patch?: { after?: string; reapprove?: boolean }) => void;
  choosePlan: (decisionId: string, tag: "a" | "b") => void;
  freeze: (note: string) => void;
  openProject: (id: string) => Promise<void>;
  replaceProject: (project: Project) => void;
  newProject: () => void;
  startGuidedExample: () => void;
  approve: (id: string) => void;
  setStatus: (id: string, status: NodeStatus) => void;
  editNode: (id: string, patch: Partial<Pick<ScopeNode, "title" | "detail" | "origin">>) => void;
  refreshEvidence: (id: string) => void;
  undo: () => void;
  redo: () => void;
  persistProject: () => Promise<void>;
  clearError: () => void;
  clearNotice: () => void;
}

export const initialState = {
  hydrated: false,
  stage: "paste" as Stage,
  project: null as Project | null,
  draftRequest: "",
  draftReply: "",
  draftChange: "",
  displayName: "This browser",
  dismissedSuggestions: [] as string[],
  analysing: false,
  reading: false,
  simulating: false,
  saving: false,
  simulation: null as SimulationState | null,
  error: "",
  notice: "",
  history: [] as Project[],
  future: [] as Project[],
};
