import type { Project } from "../scope/model";
import { getDb } from "./db";

export interface ProjectSummary {
  id: string;
  name: string;
  updatedAt: string;
  nodeCount: number;
  baselineCount: number;
  engine: Project["engine"];
}

function clone<T>(value: T): T {
  return typeof structuredClone === "function"
    ? structuredClone(value)
    : (JSON.parse(JSON.stringify(value)) as T);
}

export async function listProjects(): Promise<ProjectSummary[]> {
  const records = await getDb().projects.orderBy("updatedAt").reverse().toArray();
  return records.map((record) => ({
    id: record.data.id,
    name: record.data.name,
    updatedAt: record.data.updatedAt,
    nodeCount: record.data.nodes.length,
    baselineCount: record.data.baselines.length,
    engine: record.data.engine,
  }));
}

export async function getProject(id: string): Promise<Project | null> {
  const record = await getDb().projects.get(id);
  return record ? clone(record.data) : null;
}

export async function saveProject(project: Project): Promise<void> {
  await getDb().projects.put({ id: project.id, updatedAt: project.updatedAt, data: clone(project) });
}

export async function deleteProject(id: string): Promise<void> {
  await getDb().projects.delete(id);
}

export async function countProjects(): Promise<number> {
  return getDb().projects.count();
}

export async function getMeta(key: string): Promise<string | null> {
  const record = await getDb().meta.get(key);
  return record?.value ?? null;
}

export async function setMeta(key: string, value: string): Promise<void> {
  await getDb().meta.put({ key, value });
}

export async function removeMeta(key: string): Promise<void> {
  await getDb().meta.delete(key);
}
