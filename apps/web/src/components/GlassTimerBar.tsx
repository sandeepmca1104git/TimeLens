import { Play, Square, Trash2 } from "lucide-react";
import { formatTimerClock } from "@timelens/shared";
import { useTimer } from "../context/TimerContext";

export function GlassTimerBar() {
  const {
    activeSession,
    elapsedMs,
    busy,
    draftName,
    setDraftName,
    startTimer,
    commitActiveName,
    requestEndTimer,
    discardActiveTimer,
  } = useTimer();

  const isRunning = Boolean(activeSession);

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center px-3 tl-safe-bottom sm:px-6">
      <div className="tl-glass pointer-events-auto flex w-full max-w-3xl items-center gap-2.5 rounded-2xl px-3 py-2.5 sm:gap-3.5 sm:px-4 sm:py-3">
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
              ? "Add activity name (optional — asked on End)"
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
          <button
            type="button"
            disabled={busy}
            onClick={() => void requestEndTimer()}
            className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-danger px-4 text-sm font-semibold text-white shadow-sm transition-all hover:brightness-110 active:scale-[0.98] disabled:opacity-60"
          >
            <Square className="h-3.5 w-3.5 fill-current" />
            <span>End</span>
          </button>
        ) : (
          <button
            type="button"
            disabled={busy}
            onClick={() => void startTimer()}
            className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-fg shadow-sm transition-all hover:bg-accent-hover active:scale-[0.98] disabled:opacity-60"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            <span>Start</span>
          </button>
        )}
      </div>
    </div>
  );
}
