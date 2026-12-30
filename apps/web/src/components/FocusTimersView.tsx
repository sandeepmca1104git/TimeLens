import { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Play, RotateCcw, Square, Volume2, VolumeX } from "lucide-react";
import { formatTimerClock, type Priority } from "@timelens/shared";
import { useAuth } from "../context/AuthContext";
import { useTimer } from "../context/TimerContext";
import { api } from "../lib/api";
import { playGentleChime, unlockChimeAudio } from "../lib/sound";
import { PriorityPicker } from "./CategoryControls";

type TimerMode = "pomodoro" | "countdown";
type PomodoroPhase = "work" | "break";

interface RunningFocusTimer {
  mode: TimerMode;
  phase: PomodoroPhase;
  label: string;
  categoryId: string | null;
  priority: Priority | null;
  startedAtIso: string;
  durationMs: number;
  targetEndMs: number;
  sessionId: string | null;
}

const RING_RADIUS = 104;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export function FocusTimersView() {
  const { user } = useAuth();
  const { categories, activeSession, refresh } = useTimer();

  const [mode, setMode] = useState<TimerMode>("pomodoro");
  const [workMinutes, setWorkMinutes] = useState(25);
  const [breakMinutes, setBreakMinutes] = useState(5);
  const [countdownMinutes, setCountdownMinutes] = useState(30);
  const [label, setLabel] = useState("");
  const [categoryId, setCategoryId] = useState<string>("");
  const [priority, setPriority] = useState<Priority | null>("high");
  const [muted, setMuted] = useState(false);
  const [cyclesCompleted, setCyclesCompleted] = useState(0);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [running, setRunning] = useState<RunningFocusTimer | null>(null);
  const [remainingMs, setRemainingMs] = useState(0);
  const completingRef = useRef(false);

  const finalizeTimer = useCallback(
    async (timer: RunningFocusTimer, completedNaturally: boolean) => {
      if (completingRef.current) return;
      completingRef.current = true;
      setBusy(true);
      try {
        if (timer.sessionId) {
          await api.stopSession(timer.sessionId, {
            activityName: timer.label || (timer.mode === "pomodoro" ? "Pomodoro Focus" : "Countdown Focus"),
            categoryId: timer.categoryId,
            priority: timer.priority,
            endedAt: new Date().toISOString(),
          });
          await refresh();
        }

        if (completedNaturally && !muted) {
          playGentleChime(timer.phase === "work" ? "work-done" : "break-done");
        }

        if (timer.mode === "pomodoro") {
          if (timer.phase === "work" && completedNaturally) {
            setCyclesCompleted((c) => c + 1);
            setStatusMessage("Focus block logged! Take a short break.");
          } else if (timer.phase === "break" && completedNaturally) {
            setStatusMessage("Break complete — ready for another focus cycle.");
          } else {
            setStatusMessage("Session stopped and saved to history.");
          }
        } else {
          setStatusMessage(
            completedNaturally
              ? "Countdown complete — auto-logged to your history!"
              : "Countdown stopped and saved to history."
          );
        }

        setRunning(null);
        setRemainingMs(0);
      } catch (err) {
        setStatusMessage(err instanceof Error ? err.message : "Could not save focus session.");
      } finally {
        setBusy(false);
        completingRef.current = false;
      }
    },
    [muted, refresh]
  );

  // Wall-clock tick (immune to background tab throttling!)
  useEffect(() => {
    if (!running) return;
    const tick = () => {
      const left = Math.max(0, running.targetEndMs - Date.now());
      setRemainingMs(left);
      if (left <= 0) {
        void finalizeTimer(running, true);
      }
    };
    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [running, finalizeTimer]);

  const startFocusTimer = async (phase: PomodoroPhase = "work") => {
    if (!user || busy) return;
    if (phase === "work" && activeSession) {
      setStatusMessage("Please end your active bar timer before starting a logged focus timer.");
      return;
    }

    unlockChimeAudio();
    setStatusMessage(null);
    setBusy(true);

    const mins =
      mode === "pomodoro"
        ? phase === "work"
          ? workMinutes
          : breakMinutes
        : countdownMinutes;
    const durationMs = Math.max(1, mins) * 60_000;
    const startedAtIso = new Date().toISOString();
    const targetEndMs = Date.now() + durationMs;
    const resolvedLabel =
      label.trim() ||
      (mode === "pomodoro"
        ? phase === "work"
          ? "Pomodoro Focus"
          : "Short Break"
        : "Focus Countdown");

    try {
      let sessionId: string | null = null;
      if (phase === "work") {
        const { session } = await api.startSession({
          id: crypto.randomUUID(),
          activityName: resolvedLabel,
          categoryId: categoryId || null,
          priority,
          timezone: user.timezone,
          source: mode,
          startedAt: startedAtIso,
        });
        sessionId = session.id;
        await refresh();
      }

      setRunning({
        mode,
        phase,
        label: resolvedLabel,
        categoryId: categoryId || null,
        priority,
        startedAtIso,
        durationMs,
        targetEndMs,
        sessionId,
      });
      setRemainingMs(durationMs);
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : "Could not start focus timer.");
    } finally {
      setBusy(false);
    }
  };

  const displayDurationMs = running
    ? running.durationMs
    : (mode === "pomodoro" ? workMinutes : countdownMinutes) * 60_000;
  const displayRemainingMs = running ? remainingMs : displayDurationMs;
  const progress =
    displayDurationMs > 0
      ? Math.min(1, Math.max(0, 1 - displayRemainingMs / displayDurationMs))
      : 0;
  const strokeDashoffset = RING_CIRCUMFERENCE * (1 - progress);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-text">Focus Timers</h1>
          <p className="text-xs text-text-muted">
            Wall-clock Pomodoro and Countdown timers that auto-log completed blocks to history.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex items-center rounded-xl bg-surface-muted/80 p-1">
            {(["pomodoro", "countdown"] as const).map((m) => (
              <button
                key={m}
                type="button"
                disabled={Boolean(running)}
                onClick={() => setMode(m)}
                className={`rounded-lg px-3 py-1 text-xs font-semibold capitalize transition-all disabled:opacity-60 ${
                  mode === m
                    ? "bg-surface text-text shadow-sm"
                    : "text-text-muted hover:text-text"
                }`}
              >
                {m}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setMuted((v) => !v)}
            title={muted ? "Unmute completion chime" : "Mute completion chime"}
            aria-label={muted ? "Unmute chime" : "Mute chime"}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-surface text-text-muted hover:text-text"
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {statusMessage && (
        <div className="rounded-2xl border border-accent/25 bg-accent-soft px-4 py-3 text-xs font-medium text-accent">
          {statusMessage}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Animated SVG Progress Ring Card */}
        <section className="tl-card flex flex-col items-center justify-center rounded-3xl p-6 sm:p-8 lg:col-span-6">
          <div className="relative flex h-60 w-60 items-center justify-center">
            <svg className="h-full w-full -rotate-90" viewBox="0 0 240 240" aria-hidden="true">
              <circle
                cx="120"
                cy="120"
                r={RING_RADIUS}
                fill="none"
                stroke="var(--tl-surface-muted)"
                strokeWidth="12"
              />
              <circle
                cx="120"
                cy="120"
                r={RING_RADIUS}
                fill="none"
                stroke={running?.phase === "break" ? "var(--tl-success)" : "var(--tl-accent)"}
                strokeWidth="12"
                strokeLinecap="round"
                strokeDasharray={RING_CIRCUMFERENCE}
                strokeDashoffset={strokeDashoffset}
                className="transition-[stroke-dashoffset] duration-300 ease-linear"
              />
            </svg>

            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                {running
                  ? running.phase === "break"
                    ? "Break"
                    : running.mode === "pomodoro"
                      ? "Focus"
                      : "Countdown"
                  : mode === "pomodoro"
                    ? `${workMinutes} / ${breakMinutes} Pomodoro`
                    : "Countdown"}
              </span>
              <span className="mt-1 font-mono text-4xl font-bold tabular-nums tracking-tight text-text">
                {formatTimerClock(displayRemainingMs)}
              </span>
              {mode === "pomodoro" && (
                <span className="mt-1.5 text-[11px] text-text-muted">
                  Cycles completed: <strong className="text-text">{cyclesCompleted}</strong>
                </span>
              )}
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            {running ? (
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                disabled={busy}
                onClick={() => void finalizeTimer(running, false)}
                className="inline-flex items-center gap-2 rounded-xl bg-danger px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:brightness-110 disabled:opacity-50"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
                <span>Stop & Save</span>
              </motion.button>
            ) : (
              <>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  disabled={busy}
                  onClick={() => void startFocusTimer("work")}
                  className="inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-accent-fg shadow-sm hover:bg-accent-hover disabled:opacity-50"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  <span>{mode === "pomodoro" ? "Start Focus" : "Start Countdown"}</span>
                </motion.button>
                {mode === "pomodoro" && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void startFocusTimer("break")}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface px-4 py-2.5 text-sm font-medium text-text-muted hover:text-text"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Break ({breakMinutes}m)</span>
                  </button>
                )}
              </>
            )}
          </div>
        </section>

        {/* Configuration panel */}
        <section className="tl-card space-y-4 rounded-3xl p-5 sm:p-6 lg:col-span-6">
          <h2 className="text-sm font-semibold text-text">Session Setup</h2>

          <div>
            <label
              htmlFor="focus-label"
              className="mb-1.5 block text-xs font-medium text-text-muted"
            >
              Activity name
            </label>
            <input
              id="focus-label"
              type="text"
              disabled={Boolean(running)}
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder={
                mode === "pomodoro" ? "e.g. System architecture sprint" : "e.g. Deep reading block"
              }
              className="w-full rounded-xl border border-border bg-bg px-3.5 py-2.5 text-sm text-text placeholder:text-text-muted/65 focus:border-accent focus:outline-none disabled:opacity-60"
            />
          </div>

          {mode === "pomodoro" ? (
            <div className="space-y-2.5">
              <span className="block text-xs font-medium text-text-muted">Presets</span>
              <div className="flex flex-wrap gap-2">
                {[
                  { w: 25, b: 5, label: "25 / 5 Classic" },
                  { w: 50, b: 10, label: "50 / 10 Deep" },
                  { w: 15, b: 3, label: "15 / 3 Quick" },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    disabled={Boolean(running)}
                    onClick={() => {
                      setWorkMinutes(preset.w);
                      setBreakMinutes(preset.b);
                    }}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-all ${
                      workMinutes === preset.w && breakMinutes === preset.b
                        ? "border-accent bg-accent-soft text-accent"
                        : "border-border bg-surface-muted/60 text-text-muted hover:text-text"
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-2.5">
              <span className="block text-xs font-medium text-text-muted">Duration (minutes)</span>
              <div className="flex flex-wrap gap-2">
                {[10, 15, 30, 45, 60].map((m) => (
                  <button
                    key={m}
                    type="button"
                    disabled={Boolean(running)}
                    onClick={() => setCountdownMinutes(m)}
                    className={`rounded-lg border px-3 py-1.5 font-mono text-xs font-semibold transition-all ${
                      countdownMinutes === m
                        ? "border-accent bg-accent-soft text-accent"
                        : "border-border bg-surface-muted/60 text-text-muted hover:text-text"
                    }`}
                  >
                    {m}m
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <label
              htmlFor="focus-category"
              className="mb-1.5 block text-xs font-medium text-text-muted"
            >
              Category (optional)
            </label>
            <select
              id="focus-category"
              disabled={Boolean(running)}
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full rounded-xl border border-border bg-bg px-3 py-2 text-sm text-text focus:border-accent focus:outline-none disabled:opacity-60"
            >
              <option value="">No category</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-medium text-text-muted">
              Priority (optional)
            </span>
            <PriorityPicker value={priority} onChange={setPriority} allowClear />
          </div>
        </section>
      </div>
    </div>
  );
}
