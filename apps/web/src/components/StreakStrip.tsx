import { useMemo } from "react";
import { Flame, Trophy } from "lucide-react";
import {
  aggregateDailyTotals,
  COLOR_TOKEN_META,
  computeStreak,
  formatDurationCompact,
  type CategoryDto,
  type TimeSessionDto,
} from "@timelens/shared";
import { BreathingDot } from "./BreathingDot";

interface StreakStripProps {
  sessions: TimeSessionDto[];
  categories: CategoryDto[];
  timezone: string;
  todayKey: string;
}

function getMilestoneLabel(days: number): string | null {
  if (days >= 30) return "30d Master";
  if (days >= 14) return "14d Strong";
  if (days >= 7) return "7d Week";
  if (days >= 3) return "3d Spark";
  return null;
}

export function StreakStrip({ sessions, categories, timezone, todayKey }: StreakStripProps) {
  const overallStreak = useMemo(() => {
    const totals = aggregateDailyTotals(sessions, timezone);
    return computeStreak(totals, todayKey, 15);
  }, [sessions, timezone, todayKey]);

  const categoryStreaks = useMemo(() => {
    return categories
      .filter((c) => c.kind !== "leak")
      .map((cat) => {
        const catSessions = sessions.filter((s) => s.categoryId === cat.id);
        const totals = aggregateDailyTotals(catSessions, timezone);
        const summary = computeStreak(totals, todayKey, 10);
        return { category: cat, summary };
      })
      .filter((item) => item.summary.currentStreak > 0 || item.summary.longestStreak > 0)
      .sort((a, b) => b.summary.currentStreak - a.summary.currentStreak)
      .slice(0, 3);
  }, [sessions, categories, timezone, todayKey]);

  const milestone = getMilestoneLabel(overallStreak.currentStreak);

  return (
    <section className="tl-card rounded-2xl p-4 sm:p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-accent-soft text-accent">
            <Flame className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-semibold text-text">Consistency Streak</h2>
              {milestone && (
                <span className="inline-flex items-center gap-1 rounded-full bg-success-soft px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-success">
                  <Trophy className="h-3 w-3" />
                  {milestone}
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-text-muted">
              <span className="font-mono font-semibold text-text">
                {overallStreak.currentStreak} day{overallStreak.currentStreak === 1 ? "" : "s"}
              </span>{" "}
              current · Best{" "}
              <span className="font-mono font-semibold text-text">
                {overallStreak.longestStreak}d
              </span>{" "}
              <span className="opacity-75">(≥{overallStreak.thresholdMinutes}m/day)</span>
            </p>
          </div>
        </div>

        {/* Last 7 days qualification strip */}
        <div className="flex items-center gap-2" aria-label="Last 7 days streak history">
          {overallStreak.last7Days.map((day) => {
            const label = day.dateKey.slice(5);
            const weekday = new Intl.DateTimeFormat(undefined, {
              weekday: "narrow",
              timeZone: "UTC",
            }).format(new Date(`${day.dateKey}T12:00:00Z`));
            return (
              <div
                key={day.dateKey}
                title={`${label}: ${formatDurationCompact(day.ms)}${
                  day.qualified ? " ✓" : ""
                }`}
                className="flex flex-col items-center gap-1"
              >
                <span
                  className={`flex h-7 w-7 items-center justify-center rounded-lg border text-[11px] font-semibold transition-colors ${
                    day.qualified
                      ? "border-accent bg-accent text-accent-fg"
                      : day.dateKey === todayKey
                        ? "border-accent/45 bg-accent-soft text-accent"
                        : "border-border bg-surface-muted/70 text-text-muted"
                  }`}
                >
                  {weekday}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {categoryStreaks.length > 0 && (
        <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-border/70 pt-3">
          <span className="text-[11px] font-medium uppercase tracking-wider text-text-muted">
            Habit streaks:
          </span>
          {categoryStreaks.map(({ category, summary }) => (
            <span
              key={category.id}
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-muted/60 px-2.5 py-0.5 text-[11px] font-medium text-text"
            >
              <BreathingDot
                color={COLOR_TOKEN_META[category.colorToken]?.hex ?? "#64748b"}
                size="xs"
              />
              <span>{category.name}</span>
              <span className="font-mono font-semibold text-accent">
                {summary.currentStreak}d
              </span>
            </span>
          ))}
        </div>
      )}
    </section>
  );
}
