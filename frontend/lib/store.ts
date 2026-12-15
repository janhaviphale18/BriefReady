import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { analyzeRequest, readReply } from "./api";
import { dexieStateStorage } from "./storage/stateStorage";
import { buildBrief } from "./brief";
import { buildForks, rankOpenDecisions } from "./ranking";
import { decisionFor } from "./decisions";
import { analysisEntry, createId, editEntry, proposalEntry, replyEntry, verdictEntry } from "./ledger";
import { useBriefLibrary } from "./library";
import { hasHedge, hasNegation, quoteExists } from "./quotes";
import type {
  BriefSnapshot,
  Engine,
  ForkCard,
  LedgerEntry,
  Proposal,
  Question,
  ReplyRound,
  Requirement,
  SavedBrief,
  Status,
  VagueTerm,
} from "./types";

interface UndoSnapshot {
  requirements: Requirement[];
  vagueTerms: VagueTerm[];
  availableForks: ForkCard[];
  forks: ForkCard[];
  questions: Question[];
  replyRounds: ReplyRound[];
  proposals: Proposal[];
  ledger: LedgerEntry[];
  briefDraft: string;
  briefEdited: boolean;
}

interface RequirementEdit {
  status: Status;
  value: string;
  quote: string;
}

interface ActionResult {
  ok: boolean;
  error?: string;
}

interface WorkspaceStore {
  hydrated: boolean;
  step: number;
  request: string;
  analysedRequest: string;
  requirements: Requirement[];
  vagueTerms: VagueTerm[];
  availableForks: ForkCard[];
  forks: ForkCard[];
  questions: Question[];
  replyRounds: ReplyRound[];
  proposals: Proposal[];
  ledger: LedgerEntry[];
  briefDraft: string;
  briefEdited: boolean;
  analysisEngine: Engine | null;
  analysisNotice: string;
  analysisSaved: boolean;
  requestDirty: boolean;
  currentBriefId: string | null;
  currentBriefName: string;
  draftReply: string;
  analysing: boolean;
  reading: boolean;
  error: string;
  notice: string;
  history: UndoSnapshot[];
  setHydrated: (value: boolean) => void;
  refreshDerived: () => void;
  setRequest: (request: string) => void;
  setStep: (step: number) => void;
  setDraftReply: (reply: string) => void;
  analyse: () => Promise<void>;
  readClientReply: () => Promise<void>;
  acceptProposal: (id: string, edits?: { status: Status; value: string }) => ActionResult;
  rejectProposal: (id: string) => void;
  undoLastVerdict: () => void;
  addRequirement: (edit: RequirementEdit & { decisionKey: Requirement["decisionKey"] }) => ActionResult;
  updateRequirement: (id: string, edit: RequirementEdit) => ActionResult;
  deleteRequirement: (id: string) => void;
  setBriefDraft: (value: string) => void;
  regenerateBrief: () => void;
  saveCurrent: (name: string) => string;
  openSaved: (brief: SavedBrief) => void;
  resetWorkspace: () => void;
  clearError: () => void;
  clearNotice: () => void;
}

interface PersistedWorkspace {
  step: number;
  request: string;
  analysedRequest: string;
  requirements: Requirement[];
  vagueTerms: VagueTerm[];
  availableForks: ForkCard[];
  forks: ForkCard[];
  questions: Question[];
  replyRounds: ReplyRound[];
  proposals: Proposal[];
  ledger: LedgerEntry[];
  briefDraft: string;
  briefEdited: boolean;
  analysisEngine: Engine | null;
  analysisNotice: string;
  analysisSaved: boolean;
  requestDirty: boolean;
  currentBriefId: string | null;
  currentBriefName: string;
  draftReply: string;
}

const initialState = {
  hydrated: false,
  step: 0,
  request: "",
  analysedRequest: "",
  requirements: [] as Requirement[],
  vagueTerms: [] as VagueTerm[],
  availableForks: [] as ForkCard[],
  forks: [] as ForkCard[],
  questions: [] as Question[],
  replyRounds: [] as ReplyRound[],
  proposals: [] as Proposal[],
  ledger: [] as LedgerEntry[],
  briefDraft: "",
  briefEdited: false,
  analysisEngine: null as Engine | null,
  analysisNotice: "",
  analysisSaved: false,
  requestDirty: false,
  currentBriefId: null as string | null,
  currentBriefName: "",
  draftReply: "",
  analysing: false,
  reading: false,
  error: "",
  notice: "",
  history: [] as UndoSnapshot[],
};

function derive(
  request: string,
  requirements: Requirement[],
  vagueTerms: VagueTerm[],
  availableForks: ForkCard[],
  keepBrief: boolean,
  existingBrief: string,
): { questions: Question[]; forks: ForkCard[]; briefDraft: string } {
  const questions = rankOpenDecisions(requirements);
  const forks = buildForks(requirements, availableForks);
  const briefDraft = keepBrief
    ? existingBrief
    : buildBrief({ request, requirements, vagueTerms, questions });
  return { questions, forks, briefDraft };
}

function undoSnapshot(state: WorkspaceStore): UndoSnapshot {
  return {
    requirements: state.requirements,
    vagueTerms: state.vagueTerms,
    availableForks: state.availableForks,
    forks: state.forks,
    questions: state.questions,
    replyRounds: state.replyRounds,
    proposals: state.proposals,
    ledger: state.ledger,
    briefDraft: state.briefDraft,
    briefEdited: state.briefEdited,
  };
}

function snapshotOf(state: WorkspaceStore): BriefSnapshot {
  return {
    request: state.request,
    requirements: state.requirements,
    vagueTerms: state.vagueTerms,
    forks: state.availableForks,
    questions: state.questions,
    replyRounds: state.replyRounds,
    proposals: state.proposals,
    ledger: state.ledger,
    briefDraft: state.briefDraft,
    briefEdited: state.briefEdited,
    analysisEngine: state.analysisEngine,
    analysisNotice: state.analysisNotice,
    analysisSaved: state.analysisSaved,
    step: state.step,
  };
}

function markRoundVerdict(rounds: ReplyRound[], proposalId: string, verdict: Proposal["verdict"]): ReplyRound[] {
  return rounds.map((round) => ({
    ...round,
    proposals: round.proposals.map((proposal) => (proposal.id === proposalId ? { ...proposal, verdict } : proposal)),
  }));
}

function applyProposal(requirements: Requirement[], proposal: Proposal, after: Proposal["after"]): Requirement[] {
  const existing = requirements.find((requirement) => requirement.decisionKey === proposal.decisionKey);
  if (existing) {
    return requirements.map((requirement) =>
      requirement.decisionKey === proposal.decisionKey
        ? {
            ...requirement,
            status: after.status,
            value: after.value,
            quote: proposal.quote,
            source: "reply",
            reason: proposal.reason,
          }
        : requirement,
    );
  }
  return [
    ...requirements,
    {
      id: proposal.decisionKey,
      decisionKey: proposal.decisionKey,
      title: decisionFor(proposal.decisionKey).title,
      value: after.value,
      status: after.status,
      quote: proposal.quote,
      source: "reply",
      reason: proposal.reason,
    },
  ];
}

function validateProposalEdit(proposal: Proposal, after: Proposal["after"]): string | null {
  const value = after.value.trim();
  if (after.status !== "Missing" && value.length === 0) {
    return "Add a short value before approving.";
  }
  if (after.status === "Confirmed") {
    const quote = proposal.quote.replace(/^\s*no\s*[,;:]\s*/i, "");
    if (hasHedge(quote)) {
      return "That quote is hedged. A Confirmed decision needs definite words from the client.";
    }
    if (hasNegation(quote)) {
      return "A negated quote cannot confirm a requirement. Keep it Excluded or Unclear.";
    }
  }
  return null;
}

function validateEdit(request: string, edit: RequirementEdit): string | null {
  const value = edit.value.trim();
  const quote = edit.quote.trim();
  if (edit.status !== "Missing" && value.length === 0) {
    return "Add a short value before saving.";
  }
  if (quote && !quoteExists(request, quote)) {
    return "That quote is not in the original request. Copy an exact phrase from the request.";
  }
  if (edit.status === "Confirmed") {
    if (!quote) return "A Confirmed decision needs an exact quote from the request.";
    if (hasHedge(quote)) return "That quote is hedged. Keep the decision Unclear until the client states a definite outcome.";
    if (hasNegation(quote)) return "A negated quote cannot confirm a requirement.";
  }
  return null;
}

export const useWorkspaceStore = create<WorkspaceStore>()(
  persist(
    (set, get) => ({
      ...initialState,
      setHydrated: (value) => set({ hydrated: value }),
      refreshDerived: () => {
        const state = get();
        const derived = derive(
          state.request,
          state.requirements,
          state.vagueTerms,
          state.availableForks,
          state.briefEdited,
          state.briefDraft,
        );
        set({ ...derived, hydrated: true });
      },
      setRequest: (request) => {
        const state = get();
        if (request === state.request) return;
        if (state.requirements.length > 0) {
          const dirty = request !== state.analysedRequest;
          set({
            request,
            requestDirty: dirty,
            notice: dirty
              ? "The request changed. Re-run the check so every quote matches the new text."
              : "",
          });
          return;
        }
        set({ request, requestDirty: false });
      },
      setStep: (step) => {
        const state = get();
        if (step > 0 && state.requirements.length === 0) return;
        const next = Math.max(0, Math.min(4, step));
        set({ step: next, error: "", notice: "" });
      },
      setDraftReply: (draftReply) => set({ draftReply }),
      analyse: async () => {
        const request = get().request.trim();
        if (request.length < 20) {
          set({ error: "Add at least 20 characters so there is something to check." });
          return;
        }
        if (request.length > 4000) {
          set({ error: "Keep the request under 4000 characters." });
          return;
        }
        set({
          analysing: true,
          error: "",
          notice: "",
          step: 0,
          requirements: [],
          vagueTerms: [],
          availableForks: [],
          forks: [],
          questions: [],
          replyRounds: [],
          proposals: [],
          ledger: [],
          briefDraft: "",
          briefEdited: false,
          analysisEngine: null,
          analysisNotice: "",
          analysisSaved: false,
          requestDirty: false,
          history: [],
          currentBriefId: null,
          currentBriefName: "",
        });
        try {
          const result = await analyzeRequest(request);
          const derived = derive(request, result.requirements, result.vagueTerms, result.forks, false, "");
          set({
            analysing: false,
            step: 1,
            request,
            analysedRequest: request,
            requirements: result.requirements,
            vagueTerms: result.vagueTerms,
            availableForks: result.forks,
            forks: derived.forks,
            questions: derived.questions,
            briefDraft: derived.briefDraft,
            ledger: [
              analysisEntry(result.requirements, result.analysedAt, result.engine, result.saved),
            ],
            analysisEngine: result.engine,
            analysisNotice: result.notice,
            analysisSaved: result.sample,
            requestDirty: false,
            notice: "",
            history: [],
          });
        } catch (error) {
          set({
            analysing: false,
            error: error instanceof Error ? error.message : "The check failed. Your request is kept.",
          });
        }
      },
      readClientReply: async () => {
        const state = get();
        const reply = state.draftReply.trim();
        if (!reply) {
          set({ error: "Paste the client reply first." });
          return;
        }
        if (state.requirements.length === 0) {
          set({ error: "Check the original request before reading a reply." });
          return;
        }
        if (state.proposals.length > 0) {
          set({ error: "Decide the pending proposals first." });
          return;
        }
        set({ reading: true, error: "", notice: "" });
        try {
          const result = await readReply(
            state.request,
            reply,
            state.requirements.map(({ decisionKey, status, value }) => ({ decisionKey, status, value })),
          );
          const round: ReplyRound = {
            id: createId(),
            text: reply,
            at: result.readAt,
            engine: result.engine,
            ...(result.model ? { model: result.model } : {}),
            proposals: result.proposals,
            notice: result.notice,
          };
          const at = result.readAt;
          const nextLedger: LedgerEntry[] = [
            ...state.ledger,
            replyEntry(reply, at, state.replyRounds.length + 1),
            ...result.proposals.map(proposalEntry),
          ];
          set({
            reading: false,
            replyRounds: [...state.replyRounds, round],
            proposals: result.proposals,
            ledger: nextLedger,
            draftReply: "",
            notice: result.notice,
          });
        } catch (error) {
          set({
            reading: false,
            error: error instanceof Error ? error.message : "The reply could not be read. It is kept.",
          });
        }
      },
      acceptProposal: (id, edits) => {
        const state = get();
        const proposal = state.proposals.find((entry) => entry.id === id);
        if (!proposal) return { ok: false, error: "That proposal is no longer waiting for a verdict." };
        const after = edits
          ? {
              status: edits.status,
              value: edits.status === "Missing" ? "Not decided" : edits.value.trim(),
            }
          : proposal.after;
        const problem = validateProposalEdit(proposal, after);
        if (problem) return { ok: false, error: problem };
        const edited = after.status !== proposal.after.status || after.value !== proposal.after.value;
        const verdictLabel: "Approved" | "Approved with edits" = edited ? "Approved with edits" : "Approved";
        const at = new Date().toISOString();
        const requirements = applyProposal(state.requirements, proposal, after);
        const ledger = [
          ...state.ledger,
          verdictEntry(proposal, verdictLabel, after, at),
        ];
        const rounds = markRoundVerdict(state.replyRounds, id, edited ? "edited" : "accepted");
        const derived = derive(
          state.request,
          requirements,
          state.vagueTerms,
          state.availableForks,
          state.briefEdited,
          state.briefDraft,
        );
        set({
          requirements,
          ledger,
          replyRounds: rounds,
          proposals: state.proposals.filter((entry) => entry.id !== id),
          questions: derived.questions,
          forks: derived.forks,
          briefDraft: derived.briefDraft,
          history: [...state.history, undoSnapshot(state)].slice(-10),
          notice: edited
            ? "Edited verdict saved. The receipt uses your wording."
            : "Approved. The receipt and checklist have moved.",
          error: "",
        });
        return { ok: true };
      },
      rejectProposal: (id) => {
        const state = get();
        const proposal = state.proposals.find((entry) => entry.id === id);
        if (!proposal) return;
        const at = new Date().toISOString();
        set({
          proposals: state.proposals.filter((entry) => entry.id !== id),
          replyRounds: markRoundVerdict(state.replyRounds, id, "rejected"),
          ledger: [...state.ledger, verdictEntry(proposal, "Rejected", proposal.after, at)],
          history: [...state.history, undoSnapshot(state)].slice(-10),
          notice: "Rejected. Nothing changed in the brief.",
          error: "",
        });
      },
      undoLastVerdict: () => {
        const state = get();
        const last = state.history[state.history.length - 1];
        if (!last) {
          set({ notice: "There is no verdict to undo yet." });
          return;
        }
        set({
          ...last,
          history: state.history.slice(0, -1),
          notice: "Last verdict undone. The proposal is back for review.",
          error: "",
        });
      },
      addRequirement: (edit) => {
        const state = get();
        if (state.requirements.some((requirement) => requirement.decisionKey === edit.decisionKey)) {
          return { ok: false, error: "That decision is already on the brief. Edit the existing item instead." };
        }
        const problem = validateEdit(state.request, edit);
        if (problem) return { ok: false, error: problem };
        const at = new Date().toISOString();
        const decision = decisionFor(edit.decisionKey);
        const requirement: Requirement = {
          id: edit.decisionKey,
          decisionKey: edit.decisionKey,
          title: decision.title,
          value: edit.status === "Missing" ? "Not decided" : edit.value.trim(),
          status: edit.status,
          quote: edit.status === "Missing" ? "" : edit.quote.trim(),
          source: "manual",
          reason: "Added by the freelancer.",
        };
        const requirements = [...state.requirements, requirement];
        const derived = derive(
          state.request,
          requirements,
          state.vagueTerms,
          state.availableForks,
          state.briefEdited,
          state.briefDraft,
        );
        set({
          requirements,
          questions: derived.questions,
          forks: derived.forks,
          briefDraft: derived.briefDraft,
          ledger: [
            ...state.ledger,
            editEntry(`Added ${decision.title}`, requirement.value, at, undefined, {
              status: requirement.status,
              value: requirement.value,
            }),
          ],
          notice: `${decision.title} added.`,
          error: "",
        });
        return { ok: true };
      },
      updateRequirement: (id, edit) => {
        const state = get();
        const existing = state.requirements.find((requirement) => requirement.id === id);
        if (!existing) return { ok: false, error: "That item is no longer on the brief." };
        const problem = validateEdit(state.request, edit);
        if (problem) return { ok: false, error: problem };
        const at = new Date().toISOString();
        const value = edit.status === "Missing" ? "Not decided" : edit.value.trim();
        const quote = edit.status === "Missing" ? "" : edit.quote.trim();
        const requirements: Requirement[] = state.requirements.map((requirement) =>
          requirement.id === id
            ? {
                ...requirement,
                status: edit.status,
                value,
                quote,
                source: "manual",
                reason: "Edited by the freelancer.",
              }
            : requirement,
        );
        const derived = derive(
          state.request,
          requirements,
          state.vagueTerms,
          state.availableForks,
          state.briefEdited,
          state.briefDraft,
        );
        set({
          requirements,
          questions: derived.questions,
          forks: derived.forks,
          briefDraft: derived.briefDraft,
          ledger: [
            ...state.ledger,
            editEntry(
              `Edited ${existing.title}`,
              `${existing.status} to ${edit.status}. ${value}`,
              at,
              { status: existing.status, value: existing.value },
              { status: edit.status, value },
            ),
          ],
          notice: "Decision updated.",
          error: "",
        });
        return { ok: true };
      },
      deleteRequirement: (id) => {
        const state = get();
        const existing = state.requirements.find((requirement) => requirement.id === id);
        if (!existing) return;
        const requirements = state.requirements.filter((requirement) => requirement.id !== id);
        const derived = derive(
          state.request,
          requirements,
          state.vagueTerms,
          state.availableForks,
          state.briefEdited,
          state.briefDraft,
        );
        set({
          requirements,
          questions: derived.questions,
          forks: derived.forks,
          briefDraft: derived.briefDraft,
          ledger: [
            ...state.ledger,
            editEntry(`Removed ${existing.title}`, `${existing.status} removed from the brief.`, new Date().toISOString()),
          ],
          notice: `${existing.title} removed.`,
          error: "",
        });
      },
      setBriefDraft: (briefDraft) => set({ briefDraft, briefEdited: true, notice: "" }),
      regenerateBrief: () => {
        const state = get();
        const briefDraft = buildBrief({
          request: state.request,
          requirements: state.requirements,
          vagueTerms: state.vagueTerms,
          questions: state.questions,
        });
        set({ briefDraft, briefEdited: false, notice: "Brief regenerated from the current decisions." });
      },
      saveCurrent: (name) => {
        const state = get();
        const id = useBriefLibrary.getState().save({
          id: state.currentBriefId,
          name,
          data: snapshotOf(state),
        });
        const savedName = name.trim() || "Untitled brief";
        set({
          currentBriefId: id,
          currentBriefName: savedName,
          notice: `Saved “${savedName}” in this browser.`,
          error: "",
        });
        return id;
      },
      openSaved: (brief) => {
        set({
          ...initialState,
          hydrated: true,
          request: brief.data.request,
          analysedRequest: brief.data.request,
          requirements: brief.data.requirements,
          vagueTerms: brief.data.vagueTerms,
          availableForks: brief.data.forks,
          forks: buildForks(brief.data.requirements, brief.data.forks),
          questions: rankOpenDecisions(brief.data.requirements),
          replyRounds: brief.data.replyRounds,
          proposals: brief.data.proposals,
          ledger: brief.data.ledger,
          briefDraft: brief.data.briefDraft,
          briefEdited: brief.data.briefEdited,
          analysisEngine: brief.data.analysisEngine,
          analysisNotice: brief.data.analysisNotice,
          analysisSaved: brief.data.analysisSaved,
          requestDirty: false,
          step:
            brief.data.requirements.length === 0
              ? 0
              : Math.max(1, Math.min(4, brief.data.step)),
          currentBriefId: brief.id,
          currentBriefName: brief.name,
          notice: `Opened “${brief.name}”.`,
        });
      },
      resetWorkspace: () => set({ ...initialState, hydrated: true }),
      clearError: () => set({ error: "" }),
      clearNotice: () => set({ notice: "" }),
    }),
    {
      name: "briefready-workspace-v1",
      storage: createJSONStorage(() => dexieStateStorage),
      partialize: (state): PersistedWorkspace => ({
        step: state.step,
        request: state.request,
        analysedRequest: state.analysedRequest,
        requirements: state.requirements,
        vagueTerms: state.vagueTerms,
        availableForks: state.availableForks,
        forks: state.forks,
        questions: state.questions,
        replyRounds: state.replyRounds,
        proposals: state.proposals,
        ledger: state.ledger,
        briefDraft: state.briefDraft,
        briefEdited: state.briefEdited,
        analysisEngine: state.analysisEngine,
        analysisNotice: state.analysisNotice,
        analysisSaved: state.analysisSaved,
        requestDirty: state.requestDirty,
        currentBriefId: state.currentBriefId,
        currentBriefName: state.currentBriefName,
        draftReply: state.draftReply,
      }),
      onRehydrateStorage: () => (state) => {
        state?.refreshDerived();
        state?.setHydrated(true);
      },
    },
  ),
);
