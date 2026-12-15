"use client";

import { useEffect, useState } from "react";
import { FolderOpen, Trash2 } from "lucide-react";
import { Dialog } from "@/components/ui/Dialog";
import { Button } from "@/components/ui/Button";
import { deleteProject, listProjects, type ProjectSummary } from "@/lib/storage/repository";
import { useScopeStore } from "@/lib/scope/store";
import { formatDateTime } from "@/lib/format";

export function ProjectPicker({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const currentProject = useScopeStore((state) => state.project);
  const openProject = useScopeStore((state) => state.openProject);
  const newProject = useScopeStore((state) => state.newProject);
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [error, setError] = useState("");
  const [confirmId, setConfirmId] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let active = true;
    listProjects()
      .then((items) => {
        if (!active) return;
        setError("");
        setConfirmId(null);
        setProjects(items);
      })
      .catch(() => {
        if (active) setError("Saved projects could not be read from this browser.");
      });
    return () => {
      active = false;
    };
  }, [open]);

  async function onOpen(id: string) {
    await openProject(id);
    onOpenChange(false);
  }

  async function onDelete(id: string) {
    if (confirmId !== id) {
      setConfirmId(id);
      return;
    }
    try {
      await deleteProject(id);
      setProjects((items) => items.filter((item) => item.id !== id));
      if (currentProject?.id === id) newProject();
      setConfirmId(null);
    } catch {
      setError("That project could not be deleted. Try again.");
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Saved projects"
      description="Everything is stored in this browser only."
    >
      {error && (
        <p role="alert" className="mb-3 rounded-lg border border-missing/25 bg-missing/5 px-3 py-2 text-xs font-semibold text-missing">
          {error}
        </p>
      )}
      {projects.length === 0 ? (
        <p className="rounded-xl border border-ink/10 bg-fog px-3 py-3 text-sm text-ink/60">
          No project has been saved yet. Paste a request to start one.
        </p>
      ) : (
        <ul className="space-y-2">
          {projects.map((project) => {
            const active = project.id === currentProject?.id;
            return (
              <li
                key={project.id}
                className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2.5 ${
                  active ? "border-cobalt/40 bg-cobalt/5" : "border-ink/10 bg-white"
                }`}
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold">{project.name}</p>
                  <p className="text-[11px] text-ink/55">
                    {project.nodeCount} nodes · {project.baselineCount} baseline
                    {project.baselineCount === 1 ? "" : "s"} · {formatDateTime(project.updatedAt)}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  {active ? (
                    <span className="chip border-cobalt/25 text-cobalt">Open</span>
                  ) : (
                    <Button variant="secondary" onClick={() => void onOpen(project.id)} className="px-3 py-1.5 text-xs">
                      <FolderOpen className="size-3.5" aria-hidden="true" />
                      Open
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    onClick={() => void onDelete(project.id)}
                    className={`px-2 py-1.5 text-xs ${confirmId === project.id ? "text-missing" : ""}`}
                    aria-label={confirmId === project.id ? `Confirm deleting ${project.name}` : `Delete ${project.name}`}
                  >
                    <Trash2 className="size-3.5" aria-hidden="true" />
                    {confirmId === project.id ? "Confirm" : ""}
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Dialog>
  );
}
