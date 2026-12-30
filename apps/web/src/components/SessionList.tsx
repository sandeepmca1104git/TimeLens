import { Clock, Pencil, Play, Trash2 } from "lucide-react";
import {
  ENERGY_MOOD_META,
  formatDurationCompact,
  formatLocalTime,
  getElapsedMs,
  getLocalDateKey,
  type CategoryDto,
  type TimeSessionDto,
} from "@timelens/shared";
import { CategoryBadge, PriorityBadge } from "./CategoryControls";

function formatDateHeading(dateKey: string, timezone: string): string {
  const todayKey = getLocalDateKey(new Date().toISOString(), timezone);
  const yesterdayKey = getLocalDateKey(new Date(Date.now() - 86_400_000).toISOString(), timezone);
  if (dateKey === todayKey) return "Today";
  if (dateKey === yesterdayKey) return "Yesterday";
  const [y, m, d] = dateKey.split("-").map(Number);
  const safeDate = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return new Intl.DateTimeFormat(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(safeDate);
}

interface SessionListProps {
  sessions: TimeSessionDto[];
  categoriesById: Map<string, CategoryDto>;
  timezone: string;
  grouped?: boolean;
  emptyTitle?: string;
  emptySubtitle?: string;
  onEdit: (session: TimeSessionDto) => void;
  onDelete: (session: TimeSessionDto) => void;
  onRestart: (session: TimeSessionDto) => void;
}

export function SessionList({
  sessions,
  categoriesById,
  timezone,
  grouped = true,
  emptyTitle = "No sessions logged yet",
  emptySubtitle = "Tap Start in the floating glass bar below to capture your first focus block.",
  onEdit,
  onDelete,
  onRestart,
}: SessionListProps) {
  if (sessions.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-border bg-surface/60 px-6 py-12 text-center">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-accent-soft text-accent">
          <Clock className="h-5 w-5" />
        </div>
        <h3 className="mt-3 text-sm font-semibold text-text">{emptyTitle}</h3>
        <p className="mx-auto mt-1 max-w-sm text-xs text-text-muted">{emptySubtitle}</p>
      </div>
    );
  }

  const groups: Array<{ key: string; label: string; totalMs: number; items: TimeSessionDto[] }> =
    [];

  if (grouped) {
    const map = new Map<string, TimeSessionDto[]>();
    for (const session of sessions) {
      const key = getLocalDateKey(session.startedAt, timezone);
      const list = map.get(key) ?? [];
      list.push(session);
      map.set(key, list);
    }
    for (const [key, items] of map.entries()) {
      const totalMs = items.reduce((acc, s) => acc + getElapsedMs(s.startedAt, s.endedAt), 0);
      groups.push({ key, label: formatDateHeading(key, timezone), totalMs, items });
    }
  } else {
    const totalMs = sessions.reduce((acc, s) => acc + getElapsedMs(s.startedAt, s.endedAt), 0);
    groups.push({ key: "all", label: "Today's sessions", totalMs, items: sessions });
  }

  return (
    <div className="space-y-6">
      {groups.map((group) => (
        <section key={group.key}>
          <div className="mb-2.5 flex items-center justify-between px-1">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-text-muted">
              {group.label}
            </h3>
            <span className="font-mono text-xs font-medium tabular-nums text-text-muted">
              Total {formatDurationCompact(group.totalMs)}
            </span>
          </div>

          <div className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface shadow-card">
            {group.items.map((session) => {
              const durationMs = getElapsedMs(session.startedAt, session.endedAt);
              const moodMeta = session.energyMood ? ENERGY_MOOD_META[session.energyMood] : null;
              const category = session.categoryId
                ? categoriesById.get(session.categoryId) ?? null
                : null;
              const startLabel = formatLocalTime(session.startedAt, timezone);
              const endLabel = session.endedAt ? formatLocalTime(session.endedAt, timezone) : "Now";

              return (
                <article
                  key={session.id}
                  className="group flex flex-col gap-2.5 px-4 py-3.5 transition-colors hover:bg-surface-muted/45 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="truncate text-sm font-semibold text-text">
                        {session.activityName || "Untitled Session"}
                      </h4>

                      {category && <CategoryBadge category={category} />}
                      {session.priority && <PriorityBadge priority={session.priority} />}

                      {session.focusQuality !== null && (
                        <span
                          title={`Focus quality ${session.focusQuality}/5`}
                          className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-medium tabular-nums text-accent"
                        >
                          Focus {session.focusQuality}/5
                        </span>
                      )}

                      {moodMeta && (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-muted/70 px-2 py-0.5 text-[11px] font-medium text-text-muted">
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              moodMeta.polarity === "positive"
                                ? "bg-success"
                                : moodMeta.polarity === "negative"
                                  ? "bg-danger"
                                  : "bg-warning"
                            }`}
                          />
                          {moodMeta.label}
                        </span>
                      )}
                    </div>

                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-text-muted">
                      <span className="tabular-nums">
                        {startLabel} – {endLabel}
                      </span>
                      {session.notes && (
                        <span className="line-clamp-1 italic opacity-85">“{session.notes}”</span>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center justify-between gap-2 sm:justify-end">
                    <span className="rounded-lg bg-surface-muted px-2.5 py-1 font-mono text-xs font-semibold tabular-nums text-text">
                      {formatDurationCompact(durationMs)}
                    </span>

                    <div className="flex items-center gap-0.5 sm:opacity-75 sm:transition-opacity sm:group-hover:opacity-100">
                      <button
                        type="button"
                        onClick={() => onRestart(session)}
                        title="Start this activity again"
                        aria-label={`Restart ${session.activityName}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-text-muted transition-colors hover:bg-accent-soft hover:text-accent"
                      >
                        <Play className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onEdit(session)}
                        title="Edit session"
                        aria-label={`Edit ${session.activityName}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-text-muted transition-colors hover:bg-surface-muted hover:text-text"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(session)}
                        title="Delete session"
                        aria-label={`Delete ${session.activityName}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-text-muted transition-colors hover:bg-danger-soft hover:text-danger"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
