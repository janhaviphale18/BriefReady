"use client";

import { useState } from "react";
import { Lock, Save } from "lucide-react";
import { useWorkspaceStore } from "@/lib/store";
import { compactName } from "@/lib/format";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";

interface SaveBriefDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function SaveBriefDialog({ open, onOpenChange }: SaveBriefDialogProps) {
  if (!open) return null;
  return <SaveBriefForm onOpenChange={onOpenChange} />;
}

function SaveBriefForm({ onOpenChange }: Pick<SaveBriefDialogProps, "onOpenChange">) {
  const request = useWorkspaceStore((state) => state.request);
  const currentBriefName = useWorkspaceStore((state) => state.currentBriefName);
  const saveCurrent = useWorkspaceStore((state) => state.saveCurrent);
  const [name, setName] = useState(() => currentBriefName || compactName(request));

  function save() {
    saveCurrent(name);
    onOpenChange(false);
  }

  return (
    <Dialog
      open
      onOpenChange={onOpenChange}
      title="Save this brief"
      description="Saved briefs stay in this browser. There is no account and no server copy."
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={save} disabled={name.trim().length === 0}>
            <Save className="size-4" aria-hidden="true" />
            Save brief
          </Button>
        </>
      }
    >
      <label className="block text-sm font-semibold">
        Brief name
        <input
          className="field mt-1"
          value={name}
          maxLength={80}
          onChange={(event) => setName(event.target.value)}
          placeholder="Restaurant website"
          autoFocus
        />
      </label>
      <p className="mt-3 flex items-start gap-2 text-xs leading-relaxed text-ink/55">
        <Lock className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
        Clearing this browser removes local briefs. Download the Markdown file if you need a copy elsewhere.
      </p>
    </Dialog>
  );
}
