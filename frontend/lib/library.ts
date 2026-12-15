import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { BriefSnapshot, SavedBrief } from "./types";
import { createId } from "./ledger";
import { dexieStateStorage } from "./storage/stateStorage";

interface SaveInput {
  id?: string | null;
  name: string;
  data: BriefSnapshot;
}

interface BriefLibraryStore {
  briefs: SavedBrief[];
  hydrated: boolean;
  save: (input: SaveInput) => string;
  rename: (id: string, name: string) => void;
  remove: (id: string) => void;
  setHydrated: (value: boolean) => void;
}

export const useBriefLibrary = create<BriefLibraryStore>()(
  persist(
    (set, get) => ({
      briefs: [],
      hydrated: false,
      save: ({ id, name, data }) => {
        const trimmed = name.trim() || "Untitled brief";
        const now = new Date().toISOString();
        const existing = id ? get().briefs.find((brief) => brief.id === id) : undefined;
        const saved: SavedBrief = existing
          ? { ...existing, name: trimmed, updatedAt: now, data }
          : { id: createId(), name: trimmed, createdAt: now, updatedAt: now, data };
        const others = get().briefs.filter((brief) => brief.id !== saved.id);
        set({ briefs: [saved, ...others] });
        return saved.id;
      },
      rename: (id, name) => {
        const trimmed = name.trim();
        if (!trimmed) return;
        set({
          briefs: get().briefs.map((brief) =>
            brief.id === id ? { ...brief, name: trimmed, updatedAt: new Date().toISOString() } : brief,
          ),
        });
      },
      remove: (id) => {
        set({ briefs: get().briefs.filter((brief) => brief.id !== id) });
      },
      setHydrated: (value) => set({ hydrated: value }),
    }),
    {
      name: "briefready-library-v1",
      storage: createJSONStorage(() => dexieStateStorage),
      partialize: (state) => ({ briefs: state.briefs }),
      onRehydrateStorage: () => (state) => {
        state?.setHydrated(true);
      },
    },
  ),
);
