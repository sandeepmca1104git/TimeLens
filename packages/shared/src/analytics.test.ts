import { describe, expect, it } from "vitest";
import {
  addDaysToDateKey,
  aggregateDailyTotals,
  computeStreak,
  splitSessionByLocalDay,
  type TimeSessionDto,
} from "./index.js";

function makeSession(overrides: Partial<TimeSessionDto>): TimeSessionDto {
  return {
    id: "00000000-0000-4000-8000-000000000001",
    userId: "00000000-0000-4000-8000-000000000099",
    activityName: "Deep work",
    notes: "",
    categoryId: null,
    plannedTaskId: null,
    priority: "high",
    startedAt: "2026-12-29T10:00:00.000Z",
    endedAt: "2026-12-29T11:00:00.000Z",
    timezone: "UTC",
    focusQuality: 4,
    energyMood: "focused",
    source: "web",
    version: 1,
    createdAt: "2026-12-29T10:00:00.000Z",
    updatedAt: "2026-12-29T11:00:00.000Z",
    deletedAt: null,
    ...overrides,
  };
}

describe("Phase 3 midnight-split aggregation & streaks", () => {
  it("adds calendar days cleanly across month and year boundaries", () => {
    expect(addDaysToDateKey("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDaysToDateKey("2026-01-01", -1)).toBe("2025-12-31");
  });

  it("splits a midnight-spanning session across two local days accurately", () => {
    const overnight = makeSession({
      startedAt: "2026-12-29T23:30:00.000Z",
      endedAt: "2026-12-30T00:45:00.000Z",
    });
    const slices = splitSessionByLocalDay(overnight, "UTC");
    expect(slices).toHaveLength(2);
    expect(slices[0].dateKey).toBe("2026-12-29");
    expect(slices[0].durationMs).toBe(30 * 60_000);
    expect(slices[1].dateKey).toBe("2026-12-30");
    expect(slices[1].durationMs).toBe(45 * 60_000);
  });

  it("computes current and longest streaks with grace for today not yet completed", () => {
    const sessions = [
      makeSession({ id: "1", startedAt: "2026-12-26T09:00:00Z", endedAt: "2026-12-26T09:30:00Z" }),
      makeSession({ id: "2", startedAt: "2026-12-27T09:00:00Z", endedAt: "2026-12-27T09:20:00Z" }),
      makeSession({ id: "3", startedAt: "2026-12-28T09:00:00Z", endedAt: "2026-12-28T09:45:00Z" }),
      // Today (2026-12-29) has 5m (< 15m threshold)
      makeSession({ id: "4", startedAt: "2026-12-29T09:00:00Z", endedAt: "2026-12-29T09:05:00Z" }),
    ];
    const totals = aggregateDailyTotals(sessions, "UTC");
    const summary = computeStreak(totals, "2026-12-29", 15);
    expect(summary.todayQualified).toBe(false);
    expect(summary.currentStreak).toBe(3); // kept alive from Dec 26–28
    expect(summary.longestStreak).toBe(3);
    expect(summary.last7Days).toHaveLength(7);
  });
});
