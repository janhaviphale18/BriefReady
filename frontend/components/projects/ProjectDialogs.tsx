"use client";

import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import type { ProjectSummary } from "@/lib/storage/repository";

export function RenameProjectDialog({
  project,
  name,
  onNameChange,
  onCancel,
  onSave,
}: {
  project: ProjectSummary | null;
  name: string;
  onNameChange: (value: string) => void;
  onCancel: () => void;
  onSave: () => void;
}) {
  return (
    <Dialog
      open={project !== null}
      onOpenChange={(open) => {
        if (!open) onCancel();
      }}
      title="Rename this project"
      footer={
        <>
          <Button variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
          <Button onClick={onSave} disabled={name.trim().length === 0}>
            Save name
          </Button>
        </>
      }
    >
      <label className="block text-sm font-semibold">
        Project name
        <input
          className="field mt-1"
          value={name}
          maxLength={120}
          onChange={(event) => onNameChange(event.target.value)}
        />
      </label>
    </Dialog>
  );
}

export function DeleteProjectDialog({
  project,
  onCancel,
  onConfirm,
}: {
  project: ProjectSummary | null;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <Dialog
      open={project !== null}
      onOpenChange={(open) => {
        if (!open) onCancel();
      }}
      title="Delete this project?"
      description="It is removed from this browser. Exported Markdown files are not affected."
      footer={
        <>
          <Button variant="ghost" onClick={onCancel}>
            Keep it
          </Button>
          <Button variant="danger" onClick={onConfirm}>
            Delete project
          </Button>
        </>
      }
    >
      <p className="text-sm text-ink/70">
        <strong>{project?.name}</strong>
      </p>
    </Dialog>
  );
}
