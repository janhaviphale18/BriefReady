"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, FolderOpen, Pencil, Plus, Trash2 } from "lucide-react";
import { useBriefLibrary } from "@/lib/library";
import { useWorkspaceStore } from "@/lib/store";
import { formatDateTime } from "@/lib/format";
import type { SavedBrief } from "@/lib/types";
import { SiteHeader } from "@/components/site/SiteHeader";
import { SkeletonLines } from "@/components/ui/Feedback";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";

export default function BriefsPage() {
  const briefs = useBriefLibrary((state) => state.briefs);
  const hydrated = useBriefLibrary((state) => state.hydrated);
  const setHydrated = useBriefLibrary((state) => state.setHydrated);
  const rename = useBriefLibrary((state) => state.rename);
  const remove = useBriefLibrary((state) => state.remove);
  const openSaved = useWorkspaceStore((state) => state.openSaved);
  const router = useRouter();
  const [renameTarget, setRenameTarget] = useState<SavedBrief | null>(null);
  const [renameName, setRenameName] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<SavedBrief | null>(null);

  useEffect(() => {
    if (useBriefLibrary.persist.hasHydrated()) {
      setHydrated(true);
      return;
    }
    return useBriefLibrary.persist.onFinishHydration(() => setHydrated(true));
  }, [setHydrated]);

  function open(brief: SavedBrief) {
    openSaved(brief);
    router.push("/workspace");
  }

  function startRename(brief: SavedBrief) {
    setRenameTarget(brief);
    setRenameName(brief.name);
  }

  function confirmRename() {
    if (!renameTarget) return;
    rename(renameTarget.id, renameName);
    setRenameTarget(null);
  }

  function confirmDelete() {
    if (!deleteTarget) return;
    remove(deleteTarget.id);
    setDeleteTarget(null);
  }

  return (
    <div className="min-h-screen">
      <SiteHeader>
        <Link href="/workspace" className="btn-primary px-4 py-2 text-xs">
          <Plus className="size-4" aria-hidden="true" />
          New brief
        </Link>
      </SiteHeader>

      <main className="mx-auto max-w-5xl px-4 pb-16 pt-8 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="eyebrow">
              <FolderOpen className="size-3.5" aria-hidden="true" />
              My briefs
            </p>
            <h1 className="mt-2 text-4xl font-extrabold tracking-[-0.04em] sm:text-5xl">Saved in this browser.</h1>
            <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-ink/65">
              No account, no database. These briefs live in this browser only. Download the Markdown file if you need a
              copy elsewhere.
            </p>
          </div>
          <span className="chip">{briefs.length} saved</span>
        </div>

        {!hydrated ? (
          <div className="mt-6" aria-busy="true">
            <SkeletonLines count={3} />
          </div>
        ) : briefs.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-dashed border-ink/20 bg-white p-10 text-center">
            <FolderOpen className="mx-auto size-9 text-ink/25" aria-hidden="true" />
            <h2 className="mt-3 font-display text-2xl font-extrabold">No saved briefs yet.</h2>
            <p className="mx-auto mt-1 max-w-md text-sm leading-relaxed text-ink/70">
              Check a client request, take the receipt, then save it here. You can reopen and edit it later on this
              device.
            </p>
            <Button className="mt-4" onClick={() => router.push("/workspace")}>
              Start a brief
              <ArrowRight className="size-4" aria-hidden="true" />
            </Button>
          </div>
        ) : (
          <ul className="mt-6 space-y-3">
            {briefs.map((brief) => {
              const settled = brief.data.requirements.filter(
                (requirement) => requirement.status === "Confirmed" || requirement.status === "Excluded",
              ).length;
              const openCount = brief.data.requirements.length - settled;
              return (
                <li key={brief.id} className="rounded-2xl border border-ink/10 bg-white p-4 sm:p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="truncate text-xl font-extrabold">{brief.name}</h2>
                      <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-ink/70">{brief.data.request}</p>
                      <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] font-semibold text-ink/70">
                        <span className="rounded-full bg-confirmed/10 px-2 py-0.5 text-confirmed">{settled} settled</span>
                        <span className="rounded-full bg-missing/10 px-2 py-0.5 text-missing">{openCount} open</span>
                        <span className="rounded-full bg-ink/5 px-2 py-0.5">
                          Step {Math.min(brief.data.step + 1, 5)} of 5
                        </span>
                        {brief.data.analysisSaved && (
                          <span className="rounded-full bg-unclear/10 px-2 py-0.5 text-unclear">Saved sample</span>
                        )}
                        <span className="rounded-full bg-ink/5 px-2 py-0.5">Updated {formatDateTime(brief.updatedAt)}</span>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      <Button variant="secondary" onClick={() => open(brief)}>
                        Open
                        <ArrowRight className="size-4" aria-hidden="true" />
                      </Button>
                      <Button variant="ghost" onClick={() => startRename(brief)} aria-label={`Rename ${brief.name}`}>
                        <Pencil className="size-4" aria-hidden="true" />
                      </Button>
                      <Button
                        variant="ghost"
                        className="text-missing hover:bg-missing/5"
                        onClick={() => setDeleteTarget(brief)}
                        aria-label={`Delete ${brief.name}`}
                      >
                        <Trash2 className="size-4" aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </main>

      <Dialog
        open={renameTarget !== null}
        onOpenChange={(open) => {
          if (!open) setRenameTarget(null);
        }}
        title="Rename this brief"
        footer={
          <>
            <Button variant="ghost" onClick={() => setRenameTarget(null)}>
              Cancel
            </Button>
            <Button onClick={confirmRename} disabled={renameName.trim().length === 0}>
              Save name
            </Button>
          </>
        }
      >
        <label className="block text-sm font-semibold">
          Brief name
          <input
            className="field mt-1"
            value={renameName}
            maxLength={80}
            onChange={(event) => setRenameName(event.target.value)}
          />
        </label>
      </Dialog>

      <Dialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete this brief?"
        description="It is removed from this browser. A downloaded Markdown file is not affected."
        footer={
          <>
            <Button variant="ghost" onClick={() => setDeleteTarget(null)}>
              Keep it
            </Button>
            <Button variant="danger" onClick={confirmDelete}>
              Delete brief
            </Button>
          </>
        }
      >
        <p className="text-sm text-ink/70">
          <strong>{deleteTarget?.name}</strong>
        </p>
      </Dialog>
    </div>
  );
}
