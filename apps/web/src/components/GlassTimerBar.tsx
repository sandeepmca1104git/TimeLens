import { motion } from "framer-motion";
import { ChevronDown, Flag, Play, Square, Tag, Trash2 } from "lucide-react";
import {
  COLOR_TOKEN_META,
  formatTimerClock,
  PRIORITIES,
  PRIORITY_META,
  type Priority,
} from "@timelens/shared";
import { useTimer } from "../context/TimerContext";
import { BreathingDot } from "./BreathingDot";

export function GlassTimerBar() {
  const {
    activeSession,
    categories,
    categoriesById,
    elapsedMs,
    busy,
    draftName,
    setDraftName,
    draftCategoryId,
    setDraftCategoryId,
    draftPriority,
    setDraftPriority,
    startTimer,
    commitActiveName,
    updateActiveMeta,
    requestEndTimer,
    discardActiveTimer,
  } = useTimer();

  const isRunning = Boolean(activeSession);
  const selectedCategory = draftCategoryId ? categoriesById.get(draftCategoryId) ?? null : null;
  const isLeakSelected = selectedCategory?.kind === "leak";

  const handleCategoryChange = (nextId: string | null) => {
    setDraftCategoryId(nextId);
    if (isRunning) {
      void updateActiveMeta({ categoryId: nextId });
    }
  };

  const handlePriorityToggle = (next: Priority) => {
    const resolved = draftPriority === next ? null : next;
    setDraftPriority(resolved);
    if (isRunning) {
      void updateActiveMeta({ priority: resolved });
    }
  };

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center px-3 tl-safe-bottom sm:px-6">
      <div className="tl-glass pointer-events-auto w-full max-w-3xl overflow-hidden rounded-2xl">
        {/* Primary single-row bar */}
        <div className="flex items-center gap-2.5 px-3 py-2.5 sm:gap-3.5 sm:px-4 sm:py-3">
          {/* Live pulsing status dot */}
          <div className="relative flex h-3 w-3 shrink-0 items-center justify-center">
            {isRunning ? (
              <>
                <span className="tl-pulse-ring absolute inset-0 rounded-full bg-danger" />
                <span className="relative h-2.5 w-2.5 rounded-full bg-danger" />
              </>
            ) : (
              <span className="h-2.5 w-2.5 rounded-full bg-text-muted/35" />
            )}
          </div>

          {/* Optional activity input */}
          <input
            type="text"
            value={draftName}
            onChange={(e) => setDraftName(e.target.value)}
            onBlur={() => {
              if (isRunning) void commitActiveName(draftName);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                if (!isRunning) {
                  void startTimer(draftName);
                } else {
                  void commitActiveName(draftName);
                  e.currentTarget.blur();
                }
              }
            }}
            placeholder={
              isRunning
                ? "Activity name (optional — asked on End)"
                : "What are you focusing on? (optional)"
            }
            aria-label="Current activity name"
            maxLength={160}
            className="min-w-0 flex-1 bg-transparent text-sm font-medium text-text placeholder:text-text-muted/75 focus:outline-none sm:text-[15px]"
          />

          {/* Monotonic wall-clock readout */}
          <div
            className={`shrink-0 font-mono text-sm font-semibold tabular-nums tracking-tight sm:text-base ${
              isRunning ? "text-text" : "text-text-muted/70"
            }`}
            aria-live="polite"
          >
            {formatTimerClock(elapsedMs)}
          </div>

          {/* Discard button while active */}
          {isRunning && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void discardActiveTimer()}
              title="Discard running timer"
              aria-label="Discard running timer"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-text-muted transition-colors hover:bg-danger-soft hover:text-danger disabled:opacity-50"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}

          {/* Primary One-Tap Start / End */}
          {isRunning ? (
            <motion.button
              type="button"
              whileTap={{ scale: 0.95 }}
              disabled={busy}
              onClick={() => void requestEndTimer()}
              className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-danger px-4 text-sm font-semibold text-white shadow-sm transition-all hover:brightness-110 disabled:opacity-60"
            >
              <Square className="h-3.5 w-3.5 fill-current" />
              <span>End</span>
            </motion.button>
          ) : (
            <motion.button
              type="button"
              whileTap={{ scale: 0.95 }}
              disabled={busy}
              onClick={() => void startTimer()}
              className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-fg shadow-sm transition-all hover:bg-accent-hover disabled:opacity-60"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              <span>Start</span>
            </motion.button>
          )}
        </div>

        {/* Minimalist optional metadata strip: Category & Priority (H/M/L) */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 bg-surface-muted/35 px-3 py-2 sm:px-4">
          {/* Optional Category selector */}
          <div className="relative inline-flex items-center">
            {isLeakSelected ? (
              <span className="pointer-events-none absolute left-2.5 flex items-center">
                <BreathingDot color="#f43f5e" size="sm" vivid />
              </span>
            ) : selectedCategory ? (
              <span className="pointer-events-none absolute left-2.5 flex items-center">
                <BreathingDot
                  color={COLOR_TOKEN_META[selectedCategory.colorToken]?.hex ?? "#64748b"}
                  size="sm"
                  vivid
                />
              </span>
            ) : (
              <Tag className="pointer-events-none absolute left-2.5 h-3 w-3 text-text-muted/70" />
            )}

            <select
              value={draftCategoryId ?? ""}
              onChange={(e) => handleCategoryChange(e.target.value || null)}
              aria-label="Category (optional)"
              className={`appearance-none rounded-full border py-1 pl-7 pr-6 text-[11px] font-medium transition-colors focus:border-accent focus:outline-none ${
                isLeakSelected
                  ? "border-rose-500/35 bg-rose-500/10 text-rose-600 dark:text-rose-300"
                  : selectedCategory
                    ? "border-accent/30 bg-accent-soft text-accent"
                    : "border-transparent bg-transparent text-text-muted hover:border-border hover:bg-surface/70 hover:text-text"
              }`}
            >
              <option value="">Category (optional)</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                  {cat.kind === "leak" ? " (Leak)" : ""}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-2 h-3 w-3 text-text-muted/70" />
          </div>

          {/* Optional Priority pills: High / Medium / Low */}
          <div
            className="inline-flex items-center gap-1"
            role="group"
            aria-label="Priority (optional)"
          >
            <Flag className="mr-0.5 h-3 w-3 text-text-muted/60" aria-hidden="true" />
            {PRIORITIES.map((p, idx) => {
              const active = draftPriority === p;
              const activeStyle =
                p === "high"
                  ? "tl-prio-high"
                  : p === "medium"
                    ? "tl-prio-medium"
                    : "tl-prio-low";
              const dotColor =
                p === "high"
                  ? "var(--tl-prio-high)"
                  : p === "medium"
                    ? "var(--tl-prio-med)"
                    : "var(--tl-prio-low)";
              return (
                <motion.button
                  key={p}
                  type="button"
                  whileTap={{ scale: 0.94 }}
                  onClick={() => handlePriorityToggle(p)}
                  aria-pressed={active}
                  title={`Set ${PRIORITY_META[p].label} priority (click again to clear)`}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-all ${
                    active
                      ? activeStyle
                      : "border-transparent bg-transparent text-text-muted/85 hover:border-border hover:bg-surface/70 hover:text-text"
                  }`}
                >
                  <BreathingDot
                    color={dotColor}
                    size="xs"
                    vivid={active || p === "high"}
                    staggerIndex={idx}
                  />
                  <span>{PRIORITY_META[p].label}</span>
                </motion.button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
