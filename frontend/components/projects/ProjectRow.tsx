"use client";

import { ArrowRight, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { formatLocalDateTime } from "@/lib/format";
import type { ProjectSummary } from "@/lib/storage/repository";

const engineLabels: Record<string, string> = {
  gemini: "Gemini extraction",
  groq: "Groq extraction",
  rules: "Rules extraction",
  sample: "Sample",
};

export function ProjectRow({
  project,
  onOpen,
  onRename,
  onDelete,
}: {
  project: ProjectSummary;
  onOpen: () => void;
  onRename: () => void;
  onDelete: () => void;
}) {
  return (
    <li className="rounded-2xl border border-ink/10 bg-white p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="truncate text-xl font-extrabold">{project.name}</h2>
          <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] font-semibold text-ink/70">
            <span className="rounded-full bg-ink/5 px-2 py-0.5">{project.nodeCount} nodes</span>
            <span className="rounded-full bg-confirmed/10 px-2 py-0.5 text-confirmed">
              {project.baselineCount} baseline{project.baselineCount === 1 ? "" : "s"}
            </span>
            <span className="rounded-full bg-ink/5 px-2 py-0.5">
              {engineLabels[project.engine ?? ""] ?? "Unknown engine"}
            </span>
            <span className="rounded-full bg-ink/5 px-2 py-0.5">
              Updated {formatLocalDateTime(project.updatedAt)}
            </span>
          </div>
        </div>
        <div className="flex flex-wrap gap-1">
          <Button variant="secondary" onClick={onOpen}>
            Open
            <ArrowRight className="size-4" aria-hidden="true" />
          </Button>
          <Button variant="ghost" onClick={onRename} aria-label={`Rename ${project.name}`}>
            <Pencil className="size-4" aria-hidden="true" />
          </Button>
          <Button
            variant="ghost"
            className="text-missing hover:bg-missing/5"
            onClick={onDelete}
            aria-label={`Delete ${project.name}`}
          >
            <Trash2 className="size-4" aria-hidden="true" />
          </Button>
        </div>
      </div>
    </li>
  );
}
