import { getLocalDateKey, type TimeSessionDto } from "./index.js";

export interface DailySlice {
  dateKey: string;
  durationMs: number;
  session: TimeSessionDto;
}

/**
 * Convert a YYYY-MM-DD local date key + local clock midnight in `timezone`
 * to a UTC epoch timestamp (ms). Handles DST offsets accurately using Intl.
 */
function getLocalMidnightUtcMs(dateKey: string, timezone: string): number {
  const [y, m, d] = dateKey.split("-").map(Number);
  const guessUtc = Date.UTC(y, m - 1, d, 0, 0, 0);
  try {
    const formatter = new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    });
    const parts = formatter.formatToParts(new Date(guessUtc));
    const lookup = (type: Intl.DateTimeFormatPartTypes) =>
      Number(parts.find((p) => p.type === type)?.value ?? 0);
    const localHour = lookup("hour") === 24 ? 0 : lookup("hour");
    const asUtc = Date.UTC(
      lookup("year"),
      lookup("month") - 1,
      lookup("day"),
      localHour,
      lookup("minute"),
      lookup("second")
    );
    const offsetMs = asUtc - guessUtc;
    return guessUtc - offsetMs;
  } catch {
    return guessUtc;
  }
}

/**
 * Add `days` calendar days to a YYYY-MM-DD key safely in UTC calendar math.
 */
export function addDaysToDateKey(dateKey: string, days: number): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const next = new Date(Date.UTC(y, m - 1, d + days, 12, 0, 0));
  return next.toISOString().slice(0, 10);
}

/**
 * Split a session cleanly across local calendar midnight boundaries in `timezone`.
 * Ensures a 23:30–00:45 session credits 30m to Day 1 and 45m to Day 2 instead of dumping
 * all 75m onto a single day.
 */
export function splitSessionByLocalDay(
  session: TimeSessionDto,
  timezone: string,
  nowMs: number = Date.now()
): DailySlice[] {
  const startMs = Date.parse(session.startedAt);
  const endMs = session.endedAt ? Date.parse(session.endedAt) : nowMs;
  if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) {
    return [];
  }

  const slices: DailySlice[] = [];
  let cursorMs = startMs;
  let guard = 0;

  while (cursorMs < endMs && guard < 400) {
    guard += 1;
    const dateKey = getLocalDateKey(new Date(cursorMs).toISOString(), timezone);
    const nextDateKey = addDaysToDateKey(dateKey, 1);
    const nextMidnightMs = getLocalMidnightUtcMs(nextDateKey, timezone);
    const segmentEndMs = Math.min(endMs, nextMidnightMs > cursorMs ? nextMidnightMs : endMs);
    const durationMs = Math.max(0, segmentEndMs - cursorMs);

    if (durationMs > 0) {
      slices.push({ dateKey, durationMs, session });
    }
    if (segmentEndMs <= cursorMs) break;
    cursorMs = segmentEndMs;
  }

  return slices;
}

/**
 * Aggregate completed (and optionally active) sessions into YYYY-MM-DD -> totalMs map,
 * respecting local midnight splits.
 */
export function aggregateDailyTotals(
  sessions: TimeSessionDto[],
  timezone: string,
  nowMs: number = Date.now()
): Map<string, number> {
  const totals = new Map<string, number>();
  for (const session of sessions) {
    for (const slice of splitSessionByLocalDay(session, timezone, nowMs)) {
      totals.set(slice.dateKey, (totals.get(slice.dateKey) ?? 0) + slice.durationMs);
    }
  }
  return totals;
}

export interface StreakSummary {
  currentStreak: number;
  longestStreak: number;
  thresholdMinutes: number;
  todayQualified: boolean;
  last7Days: Array<{ dateKey: string; ms: number; qualified: boolean }>;
}

/**
 * Deterministic daily streak calculation:
 * - A day qualifies when tracked time >= thresholdMinutes in the user's local timezone.
 * - If today doesn't qualify yet, yesterday's active streak stays alive until midnight.
 */
export function computeStreak(
  dailyTotals: Map<string, number>,
  todayKey: string,
  thresholdMinutes = 15
): StreakSummary {
  const thresholdMs = Math.max(1, thresholdMinutes) * 60_000;
  const isQualified = (dateKey: string) => (dailyTotals.get(dateKey) ?? 0) >= thresholdMs;

  const todayQualified = isQualified(todayKey);

  // Current streak (keeps streak alive if today isn't done yet, checking from yesterday)
  let currentStreak = 0;
  let cursor = todayQualified ? todayKey : addDaysToDateKey(todayKey, -1);
  while (isQualified(cursor)) {
    currentStreak += 1;
    cursor = addDaysToDateKey(cursor, -1);
  }

  // Longest streak across all recorded qualifying dates
  const qualifiedDates = Array.from(dailyTotals.entries())
    .filter(([, ms]) => ms >= thresholdMs)
    .map(([key]) => key)
    .sort();

  let longestStreak = 0;
  let run = 0;
  let prev: string | null = null;
  for (const dateKey of qualifiedDates) {
    if (prev && addDaysToDateKey(prev, 1) === dateKey) {
      run += 1;
    } else {
      run = 1;
    }
    if (run > longestStreak) longestStreak = run;
    prev = dateKey;
  }

  // Last 7 days strip (oldest -> today)
  const last7Days: StreakSummary["last7Days"] = [];
  for (let offset = -6; offset <= 0; offset += 1) {
    const dateKey = addDaysToDateKey(todayKey, offset);
    const ms = dailyTotals.get(dateKey) ?? 0;
    last7Days.push({ dateKey, ms, qualified: ms >= thresholdMs });
  }

  return {
    currentStreak,
    longestStreak,
    thresholdMinutes,
    todayQualified,
    last7Days,
  };
}
