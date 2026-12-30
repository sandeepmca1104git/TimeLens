import { useMemo, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import {
  addDaysToDateKey,
  aggregateDailyTotals,
  formatDurationCompact,
  splitSessionByLocalDay,
  type TimeSessionDto,
} from "@timelens/shared";
import { useTimer } from "../context/TimerContext";
import { SessionList } from "./SessionList";
import { StreakStrip } from "./StreakStrip";

type ViewMode = "month" | "week";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function getMonthDays(year: number, monthIndex: number): Array<{ dateKey: string; inMonth: boolean }> {
  const firstOfMonth = new Date(Date.UTC(year, monthIndex, 1, 12, 0, 0));
  const startOffset = firstOfMonth.getUTCDay();
  const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0, 12, 0, 0)).getUTCDate();
  const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;

  const cells: Array<{ dateKey: string; inMonth: boolean }> = [];
  for (let i = 0; i < totalCells; i += 1) {
    const dayNum = i - startOffset + 1;
    const d = new Date(Date.UTC(year, monthIndex, dayNum, 12, 0, 0));
    cells.push({
      dateKey: d.toISOString().slice(0, 10),
      inMonth: d.getUTCMonth() === monthIndex,
    });
  }
  return cells;
}

function getWeekDays(anchorDateKey: string): string[] {
  const [y, m, d] = anchorDateKey.split("-").map(Number);
  const anchor = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  const sundayOffset = anchor.getUTCDay();
  const startKey = addDaysToDateKey(anchorDateKey, -sundayOffset);
  return Array.from({ length: 7 }, (_, i) => addDaysToDateKey(startKey, i));
}

export function CalendarView({
  timezone,
  onEditSession,
  onRestartSession,
}: {
  timezone: string;
  onEditSession: (session: TimeSessionDto) => void;
  onRestartSession: (session: TimeSessionDto) => void;
}) {
  const { sessions, categories, categoriesById, todayDateKey, deleteSession } = useTimer();

  const [mode, setMode] = useState<ViewMode>("month");
  const [selectedDay, setSelectedDay] = useState(todayDateKey);
  const [anchorDateKey, setAnchorDateKey] = useState(todayDateKey);

  const dailyTotals = useMemo(
    () => aggregateDailyTotals(sessions, timezone),
    [sessions, timezone]
  );

  // Precompute session list per day using midnight-split slices
  const sessionsByDay = useMemo(() => {
    const map = new Map<string, TimeSessionDto[]>();
    for (const session of sessions) {
      const slices = splitSessionByLocalDay(session, timezone);
      for (const slice of slices) {
        const existing = map.get(slice.dateKey) ?? [];
        if (!existing.some((s) => s.id === session.id)) {
          existing.push(session);
        }
        map.set(slice.dateKey, existing);
      }
    }
    return map;
  }, [sessions, timezone]);

  const [anchorYear, anchorMonth] = useMemo(() => {
    const [y, m] = anchorDateKey.split("-").map(Number);
    return [y, m - 1];
  }, [anchorDateKey]);

  const monthCells = useMemo(
    () => getMonthDays(anchorYear, anchorMonth),
    [anchorYear, anchorMonth]
  );
  const weekKeys = useMemo(() => getWeekDays(anchorDateKey), [anchorDateKey]);

  const visibleKeys = useMemo(
    () =>
      mode === "month"
        ? monthCells.filter((c) => c.inMonth).map((c) => c.dateKey)
        : weekKeys,
    [mode, monthCells, weekKeys]
  );

  const periodStats = useMemo(() => {
    let totalMs = 0;
    let activeDays = 0;
    for (const key of visibleKeys) {
      const ms = dailyTotals.get(key) ?? 0;
      if (ms > 0) {
        totalMs += ms;
        activeDays += 1;
      }
    }
    return { totalMs, activeDays };
  }, [visibleKeys, dailyTotals]);

  const headingLabel = useMemo(() => {
    if (mode === "month") {
      return new Intl.DateTimeFormat(undefined, {
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      }).format(new Date(Date.UTC(anchorYear, anchorMonth, 1, 12, 0, 0)));
    }
    const fmt = new Intl.DateTimeFormat(undefined, {
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    });
    const start = fmt.format(new Date(`${weekKeys[0]}T12:00:00Z`));
    const end = fmt.format(new Date(`${weekKeys[6]}T12:00:00Z`));
    return `${start} – ${end}`;
  }, [mode, anchorYear, anchorMonth, weekKeys]);

  const stepPeriod = (direction: -1 | 1) => {
    if (mode === "month") {
      const next = new Date(Date.UTC(anchorYear, anchorMonth + direction, 1, 12, 0, 0));
      setAnchorDateKey(next.toISOString().slice(0, 10));
    } else {
      setAnchorDateKey(addDaysToDateKey(anchorDateKey, direction * 7));
    }
  };

  const selectedSessions = sessionsByDay.get(selectedDay) ?? [];
  const selectedTotalMs = dailyTotals.get(selectedDay) ?? 0;

  const getIntensityClass = (ms: number): string => {
    const minutes = ms / 60_000;
    if (minutes <= 0) return "bg-surface";
    if (minutes < 30) return "bg-accent-soft/50";
    if (minutes < 90) return "bg-accent-soft";
    if (minutes < 180) return "bg-accent/25";
    return "bg-accent/40";
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-text">Calendar & Streaks</h1>
          <p className="text-xs text-text-muted">
            Day-wise totals split accurately at local midnight ({timezone}).
          </p>
        </div>

        <div className="inline-flex items-center rounded-xl bg-surface-muted/80 p-1">
          {(["month", "week"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={`rounded-lg px-3 py-1 text-xs font-semibold capitalize transition-all ${
                mode === m
                  ? "bg-surface text-text shadow-sm"
                  : "text-text-muted hover:text-text"
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      {/* Consistency Streaks strip */}
      <StreakStrip
        sessions={sessions}
        categories={categories}
        timezone={timezone}
        todayKey={todayDateKey}
      />

      {/* Calendar header & summary */}
      <section className="tl-card rounded-2xl p-4 sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => stepPeriod(-1)}
              aria-label="Previous period"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-bg text-text-muted hover:text-text"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <h2 className="min-w-[140px] text-center text-sm font-semibold text-text">
              {headingLabel}
            </h2>
            <button
              type="button"
              onClick={() => stepPeriod(1)}
              aria-label="Next period"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-bg text-text-muted hover:text-text"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setAnchorDateKey(todayDateKey);
                setSelectedDay(todayDateKey);
              }}
              className="ml-1 rounded-lg border border-border px-2.5 py-1 text-xs font-medium text-text-muted hover:text-text"
            >
              Today
            </button>
          </div>

          <div className="flex items-center gap-3 text-xs text-text-muted">
            <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-text">
              <CalendarDays className="h-3.5 w-3.5 text-accent" />
              {formatDurationCompact(periodStats.totalMs)}
            </span>
            <span>{periodStats.activeDays} active day{periodStats.activeDays === 1 ? "" : "s"}</span>
          </div>
        </div>

        {/* Weekday headers */}
        <div className="mb-1.5 grid grid-cols-7 gap-1.5 text-center text-[10px] font-semibold uppercase tracking-wider text-text-muted">
          {WEEKDAYS.map((day) => (
            <div key={day}>{day}</div>
          ))}
        </div>

        {/* Grid */}
        <div className="grid grid-cols-7 gap-1.5">
          {mode === "month"
            ? monthCells.map(({ dateKey, inMonth }) => {
                const ms = dailyTotals.get(dateKey) ?? 0;
                const isSelected = selectedDay === dateKey;
                const isToday = todayDateKey === dateKey;
                return (
                  <button
                    key={dateKey}
                    type="button"
                    onClick={() => setSelectedDay(dateKey)}
                    className={`flex min-h-[58px] flex-col items-start justify-between rounded-xl border p-1.5 text-left transition-all sm:min-h-[68px] sm:p-2 ${getIntensityClass(
                      ms
                    )} ${
                      isSelected
                        ? "border-accent ring-2 ring-accent/25"
                        : isToday
                          ? "border-accent/45"
                          : "border-border/70 hover:border-accent/40"
                    } ${inMonth ? "" : "opacity-40"}`}
                  >
                    <span
                      className={`text-[11px] font-semibold tabular-nums ${
                        isToday ? "text-accent" : "text-text"
                      }`}
                    >
                      {Number(dateKey.slice(8))}
                    </span>
                    {ms > 0 && (
                      <span className="rounded bg-bg/70 px-1 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-text">
                        {formatDurationCompact(ms)}
                      </span>
                    )}
                  </button>
                );
              })
            : weekKeys.map((dateKey) => {
                const ms = dailyTotals.get(dateKey) ?? 0;
                const isSelected = selectedDay === dateKey;
                const isToday = todayDateKey === dateKey;
                return (
                  <button
                    key={dateKey}
                    type="button"
                    onClick={() => setSelectedDay(dateKey)}
                    className={`flex min-h-[96px] flex-col items-start justify-between rounded-xl border p-2.5 text-left transition-all ${getIntensityClass(
                      ms
                    )} ${
                      isSelected
                        ? "border-accent ring-2 ring-accent/25"
                        : isToday
                          ? "border-accent/45"
                          : "border-border/70 hover:border-accent/40"
                    }`}
                  >
                    <span
                      className={`text-xs font-semibold tabular-nums ${
                        isToday ? "text-accent" : "text-text"
                      }`}
                    >
                      {Number(dateKey.slice(8))}
                    </span>
                    <span className="font-mono text-xs font-bold tabular-nums text-text">
                      {ms > 0 ? formatDurationCompact(ms) : "—"}
                    </span>
                  </button>
                );
              })}
        </div>
      </section>

      {/* Click-to-inspect daily logs */}
      <section className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-text-muted">
            {new Intl.DateTimeFormat(undefined, {
              weekday: "long",
              month: "short",
              day: "numeric",
              timeZone: "UTC",
            }).format(new Date(`${selectedDay}T12:00:00Z`))}
          </h3>
          <span className="font-mono text-xs font-semibold text-accent">
            {formatDurationCompact(selectedTotalMs)} tracked
          </span>
        </div>

        <SessionList
          sessions={selectedSessions}
          categoriesById={categoriesById}
          timezone={timezone}
          grouped={false}
          emptyTitle="No sessions on this day"
          emptySubtitle="Click any highlighted day above to inspect logged sessions."
          onEdit={onEditSession}
          onDelete={(s) => void deleteSession(s.id)}
          onRestart={onRestartSession}
        />
      </section>
    </div>
  );
}
