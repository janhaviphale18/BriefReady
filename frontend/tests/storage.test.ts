import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { closeDbForTests, getDb } from "@/lib/storage/db";
import { listProjects, getProject, saveProject, deleteProject } from "@/lib/storage/repository";
import {
  DISPLAY_NAME_KEY,
  LIBRARY_STORAGE_KEY,
  WORKSPACE_STORAGE_KEY,
  ensureStorageReady,
  resetStorageReadyForTests,
} from "@/lib/storage/migrate";
import { dexieStateStorage } from "@/lib/storage/stateStorage";
import { convertLegacyBrief, type LegacySavedBrief } from "@/lib/scope/legacy";
import type { LegacyWorkspaceFile } from "@/lib/scope/legacy";
import { emptyProject } from "@/lib/scope/project";

function legacyBrief(): LegacySavedBrief {
  return {
    id: "brief-a",
    name: "Bakery",
    createdAt: "2026-02-01T09:00:00.000Z",
    updatedAt: "2026-02-02T09:00:00.000Z",
    data: {
      request: "We need a bakery website. We will provide the photos.",
      requirements: [
        {
          id: "content",
          decisionKey: "content",
          title: "Content supplier",
          value: "Client supplies the photos",
          status: "Confirmed",
          quote: "We will provide the photos.",
          source: "request",
          reason: "A clear statement supports this.",
        },
      ],
    },
  };
}

async function resetDatabase(): Promise<void> {
  resetStorageReadyForTests();
  await getDb().delete();
  closeDbForTests();
  localStorage.clear();
}

beforeEach(async () => {
  await resetDatabase();
});

afterEach(async () => {
  await resetDatabase();
});

describe("storage migration", () => {
  it("moves legacy brief data into IndexedDB and converts saved briefs", async () => {
    localStorage.setItem(
      LIBRARY_STORAGE_KEY,
      JSON.stringify({ state: { briefs: [legacyBrief()] }, version: 0 }),
    );
    localStorage.setItem(DISPLAY_NAME_KEY, "Asha");
    await ensureStorageReady();
    const projects = await listProjects();
    expect(projects.length).toBe(1);
    expect(projects[0]?.name).toBe("Bakery");
    expect(projects[0]?.nodeCount).toBe(1);
    const project = await getProject(projects[0]!.id);
    expect(project?.nodes[0]?.status).toBe("approved");
    expect(project?.nodes[0]?.evidence?.status).toBe("unverified");
    expect(project?.nodes[0]?.history.some((entry) => entry.note.includes("Asha"))).toBe(true);
    const library = await dexieStateStorage.getItem(LIBRARY_STORAGE_KEY);
    expect(library).not.toBeNull();
  });

  it("recovers an unsaved legacy workspace", async () => {
    const workspace: LegacyWorkspaceFile = {
      state: {
        request: "I need a portfolio website. I will send the photos.",
        requirements: [
          {
            id: "content",
            decisionKey: "content",
            title: "Content supplier",
            value: "Client supplies the photos",
            status: "Confirmed",
            quote: "I will send the photos.",
            source: "request",
            reason: "A clear statement supports this.",
          },
        ],
        currentBriefName: "Portfolio",
      },
      version: 0,
    };
    localStorage.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify(workspace));
    await ensureStorageReady();
    const projects = await listProjects();
    expect(projects.length).toBe(1);
    expect(projects[0]?.name).toBe("Portfolio");
  });

  it("is idempotent and records a migration marker", async () => {
    localStorage.setItem(
      LIBRARY_STORAGE_KEY,
      JSON.stringify({ state: { briefs: [legacyBrief()] }, version: 0 }),
    );
    await ensureStorageReady();
    resetStorageReadyForTests();
    await ensureStorageReady();
    expect((await listProjects()).length).toBe(1);
    const marker = await getDb().meta.get("migration:round3");
    expect(marker?.value).toBe("1");
  });

  it("leaves legacy local storage in place", async () => {
    const raw = JSON.stringify({ state: { briefs: [legacyBrief()] }, version: 0 });
    localStorage.setItem(LIBRARY_STORAGE_KEY, raw);
    await ensureStorageReady();
    expect(localStorage.getItem(LIBRARY_STORAGE_KEY)).toBe(raw);
  });
});

describe("project repository", () => {
  it("saves, lists and deletes projects", async () => {
    await ensureStorageReady();
    const older = emptyProject("Older", "2026-01-01T00:00:00.000Z");
    const newer = emptyProject("Newer", "2026-02-01T00:00:00.000Z");
    await saveProject(older);
    await saveProject(newer);
    const projects = await listProjects();
    expect(projects.map((item) => item.name)).toEqual(["Newer", "Older"]);
    await deleteProject(older.id);
    expect((await listProjects()).map((item) => item.name)).toEqual(["Newer"]);
  });

  it("round trips the state storage used by Zustand", async () => {
    await ensureStorageReady();
    expect(await dexieStateStorage.getItem("key")).toBeNull();
    await dexieStateStorage.setItem("key", "value");
    expect(await dexieStateStorage.getItem("key")).toBe("value");
    await dexieStateStorage.removeItem("key");
    expect(await dexieStateStorage.getItem("key")).toBeNull();
  });

  it("keeps a converted project readable after a save cycle", async () => {
    const project = convertLegacyBrief(legacyBrief(), "Asha");
    await saveProject(project);
    const loaded = await getProject(project.id);
    expect(loaded?.nodes[0]?.title).toBe("Content supplier");
    expect(loaded?.admissions).toEqual([]);
  });
});
