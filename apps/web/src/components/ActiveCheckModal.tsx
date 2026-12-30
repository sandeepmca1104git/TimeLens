import { motion } from "framer-motion";
import { Check, Square } from "lucide-react";
import { formatTimerClock } from "@timelens/shared";
import { Logo } from "./Logo";

interface ActiveCheckModalProps {
  activityName: string;
  elapsedMs: number;
  checkMinuteMark: number;
  busy?: boolean;
  onContinue: () => void;
  onEnd: () => void;
}

/**
 * Calm 55-minute active check-in popup.
 * Prevents runaway timers while letting deep focus sessions continue effortlessly.
 */
export function ActiveCheckModal({
  activityName,
  elapsedMs,
  checkMinuteMark,
  busy = false,
  onContinue,
  onEnd,
}: ActiveCheckModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[3px]"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="active-check-title"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 360, damping: 28 }}
        className="tl-glass w-full max-w-sm rounded-3xl p-6 text-center"
      >
        <div className="mb-4 flex justify-center">
          <Logo size={38} isRunning elapsedMs={elapsedMs} />
        </div>

        <p className="text-[11px] font-semibold uppercase tracking-wider text-accent">
          {checkMinuteMark}-minute check-in
        </p>
        <h2 id="active-check-title" className="mt-1 text-xl font-bold tracking-tight text-text">
          Are you still active?
        </h2>
        <p className="mt-2 text-sm text-text-muted">
          You’ve been running{" "}
          <span className="font-semibold text-text">
            {activityName.trim() || "your focus session"}
          </span>{" "}
          for{" "}
          <span className="font-mono font-semibold tabular-nums text-text">
            {formatTimerClock(elapsedMs)}
          </span>
          .
        </p>

        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
          <button
            type="button"
            disabled={busy}
            onClick={onEnd}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-danger/30 bg-danger-soft px-4 py-2.5 text-sm font-semibold text-danger transition-all hover:bg-danger hover:text-white disabled:opacity-50"
          >
            <Square className="h-3.5 w-3.5 fill-current" />
            <span>End activity</span>
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onContinue}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-accent-fg shadow-sm transition-all hover:bg-accent-hover disabled:opacity-50"
          >
            <Check className="h-4 w-4" />
            <span>Yes, continue</span>
          </button>
        </div>
      </motion.div>
    </div>
  );
}
