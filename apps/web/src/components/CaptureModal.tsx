import { useEffect, useRef, useState, type FormEvent } from "react";
import { X } from "lucide-react";
import {
  formatDurationCompact,
  formatTimerClock,
  getElapsedMs,
  type CategoryDto,
  type EnergyMood,
  type Priority,
  type TimeSessionDto,
} from "@timelens/shared";
import { CategoryPicker, PriorityPicker } from "./CategoryControls";
import { EnergyMoodPicker, FocusQualityPicker } from "./CheckInControls";

interface CaptureModalProps {
  mode: "stop" | "edit";
  session: TimeSessionDto;
  categories: CategoryDto[];
  endedAtOverride?: string;
  busy?: boolean;
  onSave: (payload: {
    activityName: string;
    categoryId: string | null;
    priority: Priority | null;
    focusQuality: number | null;
    energyMood: EnergyMood | null;
    notes: string;
  }) => Promise<void>;
  onClose: () => void;
  onDiscard?: () => Promise<void>;
}

export function CaptureModal({
  mode,
  session,
  categories,
  endedAtOverride,
  busy = false,
  onSave,
  onClose,
  onDiscard,
}: CaptureModalProps) {
  const [activityName, setActivityName] = useState(session.activityName);
  const [categoryId, setCategoryId] = useState<string | null>(session.categoryId);
  const [priority, setPriority] = useState<Priority | null>(session.priority);
  const [focusQuality, setFocusQuality] = useState<number | null>(session.focusQuality);
  const [energyMood, setEnergyMood] = useState<EnergyMood | null>(session.energyMood);
  const [notes, setNotes] = useState(session.notes);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const durationMs = getElapsedMs(session.startedAt, endedAtOverride ?? session.endedAt);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await onSave({
      activityName: activityName.trim() || "Untitled Session",
      categoryId,
      priority,
      focusQuality,
      energyMood,
      notes: notes.trim(),
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/45 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={mode === "stop" ? "Capture session details" : "Edit session"}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="tl-slide-up max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-border bg-surface-elevated p-5 shadow-2xl sm:rounded-3xl sm:p-6 tl-safe-bottom"
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-border sm:hidden" aria-hidden="true" />

        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-accent">
              {mode === "stop" ? "Wrap up session" : "Edit session"}
            </p>
            <h2 className="mt-0.5 text-xl font-semibold tracking-tight text-text">
              {mode === "stop" ? "What did you just work on?" : session.activityName || "Session"}
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-accent-soft px-3 py-1 font-mono text-xs font-semibold tabular-nums text-accent">
              {mode === "stop" ? formatTimerClock(durationMs) : formatDurationCompact(durationMs)}
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full text-text-muted transition-colors hover:bg-surface-muted hover:text-text"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="space-y-4">
          <div>
            <label htmlFor="capture-activity" className="mb-1.5 block text-xs font-medium text-text-muted">
              Activity name
            </label>
            <input
              ref={inputRef}
              id="capture-activity"
              type="text"
              value={activityName}
              onChange={(e) => setActivityName(e.target.value)}
              placeholder="e.g. Deep work on API design, Morning walk, Reading..."
              maxLength={160}
              className="w-full rounded-xl border border-border bg-bg px-3.5 py-2.5 text-sm text-text placeholder:text-text-muted/65 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
            />
          </div>

          {categories.length > 0 && (
            <div>
              <span className="mb-1.5 block text-xs font-medium text-text-muted">
                Category <span className="opacity-70">(optional)</span>
              </span>
              <CategoryPicker categories={categories} value={categoryId} onChange={setCategoryId} />
            </div>
          )}

          <div>
            <span className="mb-1.5 block text-xs font-medium text-text-muted">
              Priority <span className="opacity-70">(optional)</span>
            </span>
            <PriorityPicker value={priority} onChange={setPriority} allowClear />
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-medium text-text-muted">
              Focus quality <span className="opacity-70">(optional)</span>
            </span>
            <FocusQualityPicker value={focusQuality} onChange={setFocusQuality} />
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-medium text-text-muted">
              Energy / Mood <span className="opacity-70">(optional)</span>
            </span>
            <EnergyMoodPicker value={energyMood} onChange={setEnergyMood} />
          </div>

          <div>
            <label htmlFor="capture-notes" className="mb-1.5 block text-xs font-medium text-text-muted">
              Quick note <span className="opacity-70">(optional)</span>
            </label>
            <textarea
              id="capture-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Key takeaway or next step..."
              maxLength={1000}
              className="w-full resize-none rounded-xl border border-border bg-bg px-3.5 py-2 text-sm text-text placeholder:text-text-muted/65 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
            />
          </div>
        </div>

        <div className="mt-6 flex items-center justify-between gap-2">
          <div>
            {mode === "stop" && onDiscard ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => void onDiscard()}
                className="rounded-xl px-3 py-2 text-xs font-medium text-danger transition-colors hover:bg-danger-soft disabled:opacity-50"
              >
                Discard
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl px-3 py-2 text-xs font-medium text-text-muted transition-colors hover:bg-surface-muted hover:text-text"
              >
                Cancel
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            {mode === "stop" && (
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-border px-3.5 py-2 text-sm font-medium text-text-muted transition-colors hover:bg-surface-muted hover:text-text"
              >
                Keep running
              </button>
            )}
            <button
              type="submit"
              disabled={busy}
              className="rounded-xl bg-accent px-5 py-2 text-sm font-semibold text-accent-fg shadow-sm transition-all hover:bg-accent-hover disabled:opacity-60"
            >
              {busy ? "Saving..." : "Save session"}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
