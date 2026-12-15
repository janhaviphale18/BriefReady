import Dexie, { type EntityTable } from "dexie";
import type { Project } from "../scope/model";

export interface ProjectRecord {
  id: string;
  updatedAt: string;
  data: Project;
}

export interface MetaRecord {
  key: string;
  value: string;
}

export type BriefReadyDatabase = Dexie & {
  projects: EntityTable<ProjectRecord, "id">;
  meta: EntityTable<MetaRecord, "key">;
};

let instance: BriefReadyDatabase | null = null;

export function getDb(): BriefReadyDatabase {
  if (instance) return instance;
  const database = new Dexie("briefready") as BriefReadyDatabase;
  database.version(1).stores({
    projects: "id, updatedAt",
    meta: "key",
  });
  instance = database;
  return database;
}

export function closeDbForTests(): void {
  if (!instance) return;
  instance.close();
  instance = null;
}
