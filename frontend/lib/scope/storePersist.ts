import { createJSONStorage, type PersistOptions } from "zustand/middleware";
import { dexieStateStorage } from "../storage/stateStorage";
import type { ScopeStore } from "./storeTypes";

type PersistedScopeState = Pick<
  ScopeStore,
  "stage" | "project" | "draftRequest" | "draftReply" | "draftChange" | "displayName" | "dismissedSuggestions"
>;

export const scopePersistOptions: PersistOptions<ScopeStore, PersistedScopeState> = {
  name: "briefready-scope-v1",
  storage: createJSONStorage(() => dexieStateStorage),
  partialize: (state) => ({
    stage: state.stage,
    project: state.project,
    draftRequest: state.draftRequest,
    draftReply: state.draftReply,
    draftChange: state.draftChange,
    displayName: state.displayName,
    dismissedSuggestions: state.dismissedSuggestions,
  }),
  onRehydrateStorage: () => (state) => {
    state?.setHydrated(true);
  },
};
