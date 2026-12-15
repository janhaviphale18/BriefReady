import type { StateStorage } from "zustand/middleware";
import { getMeta, removeMeta, setMeta } from "./repository";
import { ensureStorageReady } from "./migrate";

export const dexieStateStorage: StateStorage = {
  getItem: async (name) => {
    await ensureStorageReady();
    return getMeta(name);
  },
  setItem: async (name, value) => {
    await ensureStorageReady();
    await setMeta(name, value);
  },
  removeItem: async (name) => {
    await ensureStorageReady();
    await removeMeta(name);
  },
};
