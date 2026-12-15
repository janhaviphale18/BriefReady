import { getDb } from "./db";
import { getMeta, setMeta } from "./repository";
import {
  convertLegacyBrief,
  convertLegacyWorkspace,
  migratedProjectId,
  parseLegacyLibrary,
  parseLegacyWorkspace,
} from "../scope/legacy";

export const WORKSPACE_STORAGE_KEY = "briefready-workspace-v1";
export const LIBRARY_STORAGE_KEY = "briefready-library-v1";
export const DISPLAY_NAME_KEY = "briefready-display-name";
const MIGRATION_KEY = "migration:round3";

let ready: Promise<void> | null = null;

export function ensureStorageReady(): Promise<void> {
  ready ??= runMigration().catch((error: unknown) => {
    ready = null;
    throw error;
  });
  return ready;
}

export function resetStorageReadyForTests(): void {
  ready = null;
}

function readLocal(key: string): string | null {
  try {
    if (typeof localStorage === "undefined") return null;
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function actorName(): string {
  const stored = readLocal(DISPLAY_NAME_KEY)?.replace(/\s+/g, " ").trim();
  return stored && stored.length > 0 ? stored.slice(0, 80) : "This browser";
}

async function migrateLibrary(raw: string | null, actor: string): Promise<void> {
  if (!raw) return;
  const existingLibrary = await getMeta(LIBRARY_STORAGE_KEY);
  if (!existingLibrary) await setMeta(LIBRARY_STORAGE_KEY, raw);
  const library = parseLegacyLibrary(existingLibrary ?? raw);
  if (!library) return;
  const db = getDb();
  for (const brief of library.state.briefs) {
    const id = migratedProjectId(brief.id);
    const already = await db.projects.get(id);
    if (already) continue;
    const project = convertLegacyBrief(brief, actor);
    await db.projects.put({ id: project.id, updatedAt: project.updatedAt, data: project });
  }
}

async function migrateWorkspace(raw: string | null, actor: string): Promise<void> {
  if (!raw) return;
  const existingWorkspace = await getMeta(WORKSPACE_STORAGE_KEY);
  if (!existingWorkspace) await setMeta(WORKSPACE_STORAGE_KEY, raw);
  const workspace = parseLegacyWorkspace(existingWorkspace ?? raw);
  if (!workspace) return;
  const project = convertLegacyWorkspace(workspace, actor);
  if (!project) return;
  const db = getDb();
  const already = await db.projects.get(project.id);
  if (!already) {
    await db.projects.put({ id: project.id, updatedAt: project.updatedAt, data: project });
  }
}

async function runMigration(): Promise<void> {
  if (typeof indexedDB === "undefined") return;
  const done = await getMeta(MIGRATION_KEY);
  if (done === "1") return;
  const actor = actorName();
  const library = readLocal(LIBRARY_STORAGE_KEY);
  const workspace = readLocal(WORKSPACE_STORAGE_KEY);
  await migrateLibrary(library, actor);
  await migrateWorkspace(workspace, actor);
  await setMeta(MIGRATION_KEY, "1");
}
