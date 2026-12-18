"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, FolderOpen, Plus } from "lucide-react";
import { DeleteProjectDialog, RenameProjectDialog } from "@/components/projects/ProjectDialogs";
import { ProjectRow } from "@/components/projects/ProjectRow";
import { SiteHeader } from "@/components/site/SiteHeader";
import { Button } from "@/components/ui/Button";
import { SkeletonLines } from "@/components/ui/Feedback";
import { useScopeStore } from "@/lib/scope/store";
import {
  deleteProject,
  getProject,
  listProjects,
  saveProject,
  type ProjectSummary,
} from "@/lib/storage/repository";

export default function ProjectsPage() {
  const router = useRouter();
  const openProject = useScopeStore((state) => state.openProject);
  const newProject = useScopeStore((state) => state.newProject);
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<ProjectSummary | null>(null);
  const [renameTarget, setRenameTarget] = useState<ProjectSummary | null>(null);
  const [renameName, setRenameName] = useState("");

  async function refresh() {
    try {
      setProjects(await listProjects());
      setError("");
    } catch {
      setError("Saved projects could not be read from this browser.");
    } finally {
      setLoaded(true);
    }
  }

  useEffect(() => {
    let active = true;
    listProjects()
      .then((items) => {
        if (!active) return;
        setProjects(items);
        setLoaded(true);
      })
      .catch(() => {
        if (!active) return;
        setError("Saved projects could not be read from this browser.");
        setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);

  async function open(id: string) {
    await openProject(id);
    if (useScopeStore.getState().project?.id === id) router.push("/workspace");
  }

  function startNew() {
    newProject();
    router.push("/workspace");
  }

  function startRename(project: ProjectSummary) {
    setRenameTarget(project);
    setRenameName(project.name);
  }

  async function confirmRename() {
    if (!renameTarget) return;
    const name = renameName.trim();
    if (name.length === 0) return;
    const stored = await getProject(renameTarget.id);
    if (stored) {
      await saveProject({ ...stored, name: name.slice(0, 120), updatedAt: new Date().toISOString() });
      await refresh();
    }
    setRenameTarget(null);
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    await deleteProject(deleteTarget.id);
    const current = useScopeStore.getState().project;
    if (current?.id === deleteTarget.id) useScopeStore.setState({ project: null, stage: "paste" });
    setDeleteTarget(null);
    await refresh();
  }

  return (
    <div className="min-h-screen">
      <SiteHeader>
        <Button onClick={startNew} className="px-3 py-2 text-xs">
          <Plus className="size-4" aria-hidden="true" />
          New project
        </Button>
      </SiteHeader>

      <main className="mx-auto max-w-5xl px-4 pb-16 pt-8 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="eyebrow">
              <FolderOpen className="size-3.5" aria-hidden="true" />
              Projects
            </p>
            <h1 className="mt-2 font-display text-4xl font-extrabold tracking-[-0.04em] sm:text-5xl">
              Saved in this browser.
            </h1>
            <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-ink/65">
              Every checked request is one project. No account and no server database: open, rename or remove projects
              from this browser, and export a Markdown receipt from any frozen baseline.
            </p>
          </div>
          <span className="chip">{projects.length} saved</span>
        </div>

        {error && (
          <p className="mt-4 rounded-xl border border-missing/25 bg-missing/5 px-3.5 py-2.5 text-xs font-semibold text-missing">
            {error}
          </p>
        )}

        {!loaded ? (
          <div className="mt-6" aria-busy="true">
            <SkeletonLines count={3} />
          </div>
        ) : projects.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-dashed border-ink/20 bg-white p-10 text-center">
            <FolderOpen className="mx-auto size-9 text-ink/25" aria-hidden="true" />
            <h2 className="mt-3 font-display text-2xl font-extrabold">No saved projects yet.</h2>
            <p className="mx-auto mt-1 max-w-md text-sm leading-relaxed text-ink/70">
              Check a client request in the workspace, then freeze a baseline. It appears here automatically.
            </p>
            <Button className="mt-4" onClick={startNew}>
              Create a project
              <ArrowRight className="size-4" aria-hidden="true" />
            </Button>
          </div>
        ) : (
          <ul className="mt-6 space-y-3">
            {projects.map((project) => (
              <ProjectRow
                key={project.id}
                project={project}
                onOpen={() => void open(project.id)}
                onRename={() => startRename(project)}
                onDelete={() => setDeleteTarget(project)}
              />
            ))}
          </ul>
        )}
      </main>

      <RenameProjectDialog
        project={renameTarget}
        name={renameName}
        onNameChange={setRenameName}
        onCancel={() => setRenameTarget(null)}
        onSave={() => void confirmRename()}
      />
      <DeleteProjectDialog
        project={deleteTarget}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void confirmDelete()}
      />
    </div>
  );
}
