import { useMemo, useState, type FormEvent } from "react";
import { Check, ListTodo, Play, Plus, Trash2 } from "lucide-react";
import {
  formatDurationCompact,
  formatTargetMinutes,
  getElapsedMs,
  PRIORITY_META,
  type Priority,
} from "@timelens/shared";
import { useTimer } from "../context/TimerContext";
import { CategoryBadge, PriorityBadge, PriorityPicker } from "./CategoryControls";

type FilterMode = "all" | "high" | "medium" | "low" | "done";

export function PlanView() {
  const {
    plannedTasks,
    categories,
    categoriesById,
    sessions,
    activeSession,
    busy,
    createPlannedTask,
    updatePlannedTask,
    deletePlannedTask,
    startFromPlannedTask,
  } = useTimer();

  const [title, setTitle] = useState("");
  const [categoryId, setCategoryId] = useState<string>("");
  const [priority, setPriority] = useState<Priority>("high");
  const [targetMinutes, setTargetMinutes] = useState<string>("45");
  const [filter, setFilter] = useState<FilterMode>("all");
  const [submitting, setSubmitting] = useState(false);

  const actualByTaskId = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of sessions) {
      if (!s.plannedTaskId) continue;
      const ms = getElapsedMs(s.startedAt, s.endedAt);
      map.set(s.plannedTaskId, (map.get(s.plannedTaskId) ?? 0) + ms);
    }
    return map;
  }, [sessions]);

  const totals = useMemo(() => {
    const plannedMin = plannedTasks.reduce((acc, t) => acc + (t.targetMinutes ?? 0), 0);
    const completedCount = plannedTasks.filter((t) => t.status === "done").length;
    const actualMs = plannedTasks.reduce((acc, t) => acc + (actualByTaskId.get(t.id) ?? 0), 0);
    return { plannedMin, completedCount, actualMs };
  }, [plannedTasks, actualByTaskId]);

  const visibleTasks = useMemo(() => {
    const sorted = [...plannedTasks].sort((a, b) => {
      if (a.status === "done" && b.status !== "done") return 1;
      if (a.status !== "done" && b.status === "done") return -1;
      const prioDiff = PRIORITY_META[a.priority].rank - PRIORITY_META[b.priority].rank;
      if (prioDiff !== 0) return prioDiff;
      return a.sortOrder - b.sortOrder;
    });
    if (filter === "all") return sorted;
    if (filter === "done") return sorted.filter((t) => t.status === "done");
    return sorted.filter((t) => t.status !== "done" && t.priority === filter);
  }, [plannedTasks, filter]);

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed || submitting) return;
    setSubmitting(true);
    try {
      const parsedMinutes = targetMinutes.trim() ? Number(targetMinutes) : null;
      await createPlannedTask({
        title: trimmed,
        categoryId: categoryId || null,
        priority,
        targetMinutes:
          parsedMinutes && Number.isFinite(parsedMinutes) && parsedMinutes >= 5
            ? Math.min(1440, Math.round(parsedMinutes))
            : null,
      });
      setTitle("");
    } finally {
      setSubmitting(false);
    }
  };

  const progressPct =
    totals.plannedMin > 0
      ? Math.min(100, Math.round((totals.actualMs / (totals.plannedMin * 60_000)) * 100))
      : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-text">Plan Today</h1>
          <p className="text-xs text-text-muted">
            Prioritize what matters, set target durations, and start any task in one click.
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs text-text-muted">
          <span className="rounded-full border border-border bg-surface px-3 py-1 font-medium">
            {totals.completedCount}/{plannedTasks.length} done
          </span>
          {totals.plannedMin > 0 && (
            <span className="rounded-full border border-border bg-surface px-3 py-1 font-mono tabular-nums">
              {formatDurationCompact(totals.actualMs)} / {formatTargetMinutes(totals.plannedMin)}
            </span>
          )}
        </div>
      </div>

      {/* Planned vs Actual progress bar */}
      {totals.plannedMin > 0 && (
        <div className="rounded-2xl border border-border bg-surface p-4 shadow-card">
          <div className="mb-2 flex items-center justify-between text-xs font-medium">
            <span className="text-text-muted">Planned vs. Tracked progress</span>
            <span className="font-mono tabular-nums text-accent">{progressPct}%</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-surface-muted">
            <div
              className="h-full rounded-full bg-accent transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      )}

      {/* Quick composer */}
      <form
        onSubmit={(e) => void handleAdd(e)}
        className="rounded-2xl border border-border bg-surface p-4 shadow-card space-y-3"
      >
        <div className="flex flex-col gap-2.5 sm:flex-row">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Add a task to today's focus queue..."
            maxLength={160}
            className="flex-1 rounded-xl border border-border bg-bg px-3.5 py-2.5 text-sm text-text placeholder:text-text-muted/65 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
          />
          <button
            type="submit"
            disabled={!title.trim() || submitting}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-accent-fg shadow-sm transition-all hover:bg-accent-hover disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            <span>Add task</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <PriorityPicker value={priority} onChange={(next) => next && setPriority(next)} />

          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            aria-label="Task category"
            className="rounded-lg border border-border bg-bg px-2.5 py-1.5 text-xs font-medium text-text focus:border-accent focus:outline-none"
          >
            <option value="">No category</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
                {cat.kind === "leak" ? " (Leak)" : ""}
              </option>
            ))}
          </select>

          <label className="inline-flex items-center gap-1.5 text-xs text-text-muted">
            <span>Target</span>
            <input
              type="number"
              min={5}
              max={1440}
              step={5}
              value={targetMinutes}
              onChange={(e) => setTargetMinutes(e.target.value)}
              className="w-16 rounded-lg border border-border bg-bg px-2 py-1 text-center font-mono text-xs text-text focus:border-accent focus:outline-none"
            />
            <span>min</span>
          </label>
        </div>
      </form>

      {/* Filter pills */}
      <div className="flex flex-wrap items-center gap-1.5">
        {(
          [
            ["all", "All"],
            ["high", "High"],
            ["medium", "Medium"],
            ["low", "Low"],
            ["done", "Done"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setFilter(id)}
            className={`rounded-full px-3 py-1 text-xs font-medium transition-all ${
              filter === id
                ? "bg-accent text-accent-fg shadow-sm"
                : "border border-border bg-surface text-text-muted hover:text-text"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Task list */}
      {visibleTasks.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-surface/60 px-6 py-12 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-accent-soft text-accent">
            <ListTodo className="h-5 w-5" />
          </div>
          <h3 className="mt-3 text-sm font-semibold text-text">
            {plannedTasks.length === 0 ? "Your queue is clear" : "No tasks match this filter"}
          </h3>
          <p className="mx-auto mt-1 max-w-sm text-xs text-text-muted">
            Add 1–3 high-priority blocks above so your day stays focused before distractions creep in.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface shadow-card">
          {visibleTasks.map((task) => {
            const category = task.categoryId ? categoriesById.get(task.categoryId) ?? null : null;
            const actualMs = actualByTaskId.get(task.id) ?? 0;
            const isDone = task.status === "done";
            const isRunningThis = activeSession?.plannedTaskId === task.id;

            return (
              <div
                key={task.id}
                className={`flex flex-col gap-3 px-4 py-3.5 transition-colors hover:bg-surface-muted/40 sm:flex-row sm:items-center sm:justify-between ${
                  isDone ? "opacity-65" : ""
                }`}
              >
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      void updatePlannedTask(task.id, { status: isDone ? "todo" : "done" })
                    }
                    aria-label={isDone ? "Mark task incomplete" : "Mark task complete"}
                    className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-all ${
                      isDone
                        ? "border-success bg-success text-white"
                        : "border-border bg-bg hover:border-accent"
                    }`}
                  >
                    {isDone && <Check className="h-3.5 w-3.5" />}
                  </button>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`truncate text-sm font-semibold ${
                          isDone ? "line-through text-text-muted" : "text-text"
                        }`}
                      >
                        {task.title}
                      </span>
                      <PriorityBadge priority={task.priority} />
                      {category && <CategoryBadge category={category} />}
                      {isRunningThis && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-danger-soft px-2 py-0.5 text-[10px] font-semibold uppercase text-danger">
                          Running
                        </span>
                      )}
                    </div>

                    <div className="mt-1 flex flex-wrap items-center gap-x-3 text-xs text-text-muted">
                      {task.targetMinutes !== null && (
                        <span className="tabular-nums">
                          Target {formatTargetMinutes(task.targetMinutes)}
                        </span>
                      )}
                      {actualMs > 0 && (
                        <span className="tabular-nums text-accent">
                          Logged {formatDurationCompact(actualMs)}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 items-center justify-end gap-1.5">
                  {!isDone && (
                    <button
                      type="button"
                      disabled={busy || Boolean(activeSession)}
                      onClick={() => void startFromPlannedTask(task.id)}
                      title={
                        activeSession
                          ? "End the active timer first"
                          : "Start timer from this planned task"
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg bg-accent-soft px-3 py-1.5 text-xs font-semibold text-accent transition-all hover:bg-accent hover:text-accent-fg disabled:opacity-45"
                    >
                      <Play className="h-3 w-3 fill-current" />
                      <span>Start</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void deletePlannedTask(task.id)}
                    aria-label={`Delete ${task.title}`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-text-muted transition-colors hover:bg-danger-soft hover:text-danger"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
