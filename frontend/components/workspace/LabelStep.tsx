"use client";

import { useMemo, useState } from "react";
import { ArrowRight, Pencil, Plus, Quote, Trash2 } from "lucide-react";
import { decisionFor, decisions } from "@/lib/decisions";
import { useWorkspaceStore } from "@/lib/store";
import { statuses } from "@/lib/types";
import type { DecisionKey, Requirement, Status } from "@/lib/types";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Dialog } from "@/components/ui/Dialog";
import { Button } from "@/components/ui/Button";

type Filter = "all" | "open" | "settled";

interface EditorState {
  mode: "add" | "edit";
  id?: string;
  decisionKey: DecisionKey;
  status: Status;
  value: string;
  quote: string;
}

export function LabelStep({
  activeQuote,
  onActiveQuote,
}: {
  activeQuote: string | null;
  onActiveQuote: (quote: string | null) => void;
}) {
  const requirements = useWorkspaceStore((state) => state.requirements);
  const vagueTerms = useWorkspaceStore((state) => state.vagueTerms);
  const setStep = useWorkspaceStore((state) => state.setStep);
  const addRequirement = useWorkspaceStore((state) => state.addRequirement);
  const updateRequirement = useWorkspaceStore((state) => state.updateRequirement);
  const deleteRequirement = useWorkspaceStore((state) => state.deleteRequirement);
  const [filter, setFilter] = useState<Filter>("all");
  const [editor, setEditor] = useState<EditorState | null>(null);
  const [editorError, setEditorError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<Requirement | null>(null);

  const counts = useMemo(() => {
    const settled = requirements.filter(
      (requirement) => requirement.status === "Confirmed" || requirement.status === "Excluded",
    ).length;
    return { settled, open: requirements.length - settled };
  }, [requirements]);

  const visible = requirements.filter((requirement) => {
    if (filter === "open") return requirement.status === "Unclear" || requirement.status === "Missing";
    if (filter === "settled") return requirement.status === "Confirmed" || requirement.status === "Excluded";
    return true;
  });

  const availableDecisions = decisions.filter(
    (decision) => !requirements.some((requirement) => requirement.decisionKey === decision.key),
  );

  function openAdd() {
    const first = availableDecisions[0];
    if (!first) return;
    setEditorError("");
    setEditor({
      mode: "add",
      decisionKey: first.key,
      status: "Unclear",
      value: first.short,
      quote: "",
    });
  }

  function openEdit(requirement: Requirement) {
    setEditorError("");
    setEditor({
      mode: "edit",
      id: requirement.id,
      decisionKey: requirement.decisionKey,
      status: requirement.status,
      value: requirement.value,
      quote: requirement.quote,
    });
  }

  function saveEditor() {
    if (!editor) return;
    const edit = { status: editor.status, value: editor.value, quote: editor.quote };
    const result =
      editor.mode === "add"
        ? addRequirement({ decisionKey: editor.decisionKey, ...edit })
        : updateRequirement(editor.id ?? "", edit);
    if (!result.ok) {
      setEditorError(result.error ?? "That edit could not be saved.");
      return;
    }
    setEditor(null);
    setEditorError("");
  }

  function confirmDelete() {
    if (!deleteTarget) return;
    deleteRequirement(deleteTarget.id);
    setDeleteTarget(null);
    onActiveQuote(null);
  }

  return (
    <div className="space-y-5">
      <div>
        <p className="eyebrow">Step 2 of 5</p>
        <h2 className="mt-2 text-3xl font-extrabold sm:text-4xl">Label every decision.</h2>
        <p className="mt-2 max-w-xl text-[15px] leading-relaxed text-ink/65">
          AI proposes. Code checks that every quote exists. You decide what stays open, what is settled and what is out.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="chip">
          <span className="size-2 rounded-full bg-confirmed" aria-hidden="true" />
          {counts.settled} settled
        </span>
        <span className="chip">
          <span className="size-2 rounded-full bg-missing" aria-hidden="true" />
          {counts.open} open
        </span>
        <span className="chip">{vagueTerms.length} vague terms</span>
        <div className="ml-auto flex rounded-full border border-ink/15 bg-white p-0.5" role="group" aria-label="Filter decisions">
          {(["all", "open", "settled"] as const).map((value) => (
            <button
              key={value}
              type="button"
              className={`rounded-full px-3 py-1.5 text-xs font-semibold capitalize transition ${
                filter === value ? "bg-ink text-white" : "text-ink/60 hover:text-ink"
              }`}
              aria-pressed={filter === value}
              onClick={() => setFilter(value)}
            >
              {value}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-3">
        {visible.map((requirement) => {
          const isOpen = requirement.status === "Unclear" || requirement.status === "Missing";
          return (
            <article
              key={requirement.id}
              className={`rounded-2xl border bg-white p-4 transition ${
                activeQuote !== null && activeQuote === requirement.quote
                  ? "border-cobalt shadow-[0_0_0_3px_rgba(43,69,212,0.1)]"
                  : "border-ink/10"
              }`}
              onMouseEnter={() => onActiveQuote(requirement.quote || null)}
              onMouseLeave={() => onActiveQuote(null)}
              onFocusCapture={() => onActiveQuote(requirement.quote || null)}
              onBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget as Node | null)) onActiveQuote(null);
              }}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-bold">{requirement.title}</h3>
                    <StatusBadge status={requirement.status} />
                    {requirement.source !== "request" && (
                      <span className="text-[10px] font-bold uppercase tracking-[0.1em] text-ink/40">
                        {requirement.source}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-sm font-medium text-ink/85">{requirement.value}</p>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    className="btn-ghost px-2 py-1.5 text-xs"
                    onClick={() => openEdit(requirement)}
                    aria-label={`Edit ${requirement.title}`}
                  >
                    <Pencil className="size-3.5" aria-hidden="true" />
                    Edit
                  </button>
                  <button
                    type="button"
                    className="btn-ghost px-2 py-1.5 text-xs text-missing hover:bg-missing/5"
                    onClick={() => setDeleteTarget(requirement)}
                    aria-label={`Delete ${requirement.title}`}
                  >
                    <Trash2 className="size-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="mt-2.5 grid gap-2 sm:grid-cols-[1fr_auto] sm:items-start">
                <div className="rounded-lg bg-fog px-3 py-2">
                  {requirement.quote ? (
                    <p className="flex items-start gap-2 text-xs leading-relaxed text-ink/70">
                      <Quote className="mt-0.5 size-3.5 shrink-0 text-cobalt" aria-hidden="true" />
                      <span>“{requirement.quote}”</span>
                    </p>
                  ) : (
                    <p className="text-xs italic text-ink/45">No exact quote. {isOpen ? "Stays open." : "Manual exclusion."}</p>
                  )}
                  <p className="mt-1.5 pl-5 text-[11px] text-ink/50">{requirement.reason}</p>
                </div>
                {requirement.quote && (
                  <button
                    type="button"
                    className="justify-self-start rounded-full border border-ink/15 px-2.5 py-1 text-[11px] font-semibold text-ink/60 transition hover:border-cobalt hover:text-cobalt"
                    onFocus={() => onActiveQuote(requirement.quote)}
                    onClick={() => onActiveQuote(requirement.quote)}
                  >
                    Show in request
                  </button>
                )}
              </div>
            </article>
          );
        })}
        {visible.length === 0 && (
          <div className="rounded-2xl border border-dashed border-ink/20 bg-white p-8 text-center">
            <p className="font-semibold">Nothing in this filter.</p>
            <p className="mt-1 text-sm text-ink/55">Switch back to all decisions.</p>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button variant="secondary" onClick={openAdd} disabled={availableDecisions.length === 0}>
          <Plus className="size-4" aria-hidden="true" />
          Add a decision
        </Button>
        <Button className="ml-auto" onClick={() => setStep(2)}>
          See the forks
          <ArrowRight className="size-4" aria-hidden="true" />
        </Button>
      </div>

      <Dialog
        open={editor !== null}
        onOpenChange={(open) => {
          if (!open) {
            setEditor(null);
            setEditorError("");
          }
        }}
        title={editor?.mode === "add" ? "Add a decision" : "Edit decision"}
        description="A Confirmed decision needs an exact quote from the original request. Hedged or negated quotes stay open."
        footer={
          <>
            <Button variant="ghost" onClick={() => setEditor(null)}>
              Cancel
            </Button>
            <Button onClick={saveEditor}>Save decision</Button>
          </>
        }
      >
        {editor && (
          <div className="space-y-4">
            {editor.mode === "add" && (
              <label className="block text-sm font-semibold">
                Decision
                <select
                  className="field mt-1"
                  value={editor.decisionKey}
                  onChange={(event) => {
                    const key = event.target.value as DecisionKey;
                    const decision = decisionFor(key);
                    setEditor({ ...editor, decisionKey: key, value: decision.short });
                  }}
                >
                  {availableDecisions.map((decision) => (
                    <option key={decision.key} value={decision.key}>
                      {decision.title}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className="block text-sm font-semibold">
              Status
              <select
                className="field mt-1"
                value={editor.status}
                onChange={(event) => setEditor({ ...editor, status: event.target.value as Status })}
              >
                {statuses.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm font-semibold">
              Decided value
              <input
                className="field mt-1"
                value={editor.value}
                onChange={(event) => setEditor({ ...editor, value: event.target.value })}
                maxLength={180}
                placeholder="What exactly is agreed?"
              />
            </label>
            <label className="block text-sm font-semibold">
              Exact quote
              <textarea
                className="field mt-1 min-h-24"
                value={editor.quote}
                onChange={(event) => setEditor({ ...editor, quote: event.target.value })}
                maxLength={600}
                placeholder="Copy a phrase from the original request."
              />
            </label>
            {editor.status === "Confirmed" && (
              <p className="text-xs leading-relaxed text-ink/55">
                The quote must appear in the request, with no hedge words and no negation.
              </p>
            )}
            {editorError && (
              <p role="alert" className="rounded-lg border border-missing/20 bg-missing/5 px-3 py-2 text-sm text-missing">
                {editorError}
              </p>
            )}
          </div>
        )}
      </Dialog>

      <Dialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Remove this decision?"
        description="It leaves the receipt and checklist. The original request and its words stay untouched."
        footer={
          <>
            <Button variant="ghost" onClick={() => setDeleteTarget(null)}>
              Keep it
            </Button>
            <Button variant="danger" onClick={confirmDelete}>
              Remove decision
            </Button>
          </>
        }
      >
        <p className="text-sm text-ink/70">
          <strong>{deleteTarget?.title}</strong> — {deleteTarget?.value}
        </p>
      </Dialog>
    </div>
  );
}
