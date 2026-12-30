import { CheckCircle2, X } from "lucide-react";
import { formatDurationCompact, getElapsedMs, type EnergyMood } from "@timelens/shared";
import { useTimer } from "../context/TimerContext";
import { EnergyMoodPicker, FocusQualityPicker } from "./CheckInControls";

export function QuickCheckInToast() {
  const { recentCheckInSession, dismissCheckIn, updateSession } = useTimer();
  if (!recentCheckInSession) return null;

  const durationMs = getElapsedMs(recentCheckInSession.startedAt, recentCheckInSession.endedAt);

  const handleFocus = async (next: number | null) => {
    await updateSession(recentCheckInSession.id, { focusQuality: next });
  };

  const handleMood = async (next: EnergyMood | null) => {
    await updateSession(recentCheckInSession.id, { energyMood: next });
  };

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[7.4rem] z-30 flex justify-center px-3 sm:px-6">
      <div className="tl-slide-up pointer-events-auto w-full max-w-3xl rounded-2xl border border-border bg-surface-elevated p-3.5 shadow-card">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2 text-sm">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-success" />
            <span className="truncate font-semibold text-text">
              Saved “{recentCheckInSession.activityName}”
            </span>
            <span className="shrink-0 rounded-full bg-surface-muted px-2 py-0.5 font-mono text-xs tabular-nums text-text-muted">
              {formatDurationCompact(durationMs)}
            </span>
          </div>
          <button
            type="button"
            onClick={dismissCheckIn}
            aria-label="Dismiss check-in"
            className="rounded-lg p-1 text-text-muted hover:bg-surface-muted hover:text-text"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border/70 pt-2.5">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wide text-text-muted">
              Focus
            </span>
            <FocusQualityPicker
              compact
              value={recentCheckInSession.focusQuality}
              onChange={(next) => void handleFocus(next)}
            />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wide text-text-muted">
              Feeling
            </span>
            <EnergyMoodPicker
              compact
              value={recentCheckInSession.energyMood}
              onChange={(next) => void handleMood(next)}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
