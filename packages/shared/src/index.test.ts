import { describe, expect, it } from "vitest";
import {
  DEFAULT_CATEGORIES,
  formatDurationCompact,
  formatTargetMinutes,
  formatTimerClock,
  getElapsedMs,
  getLocalDateKey,
  CreatePlannedTaskSchema,
  StopSessionSchema,
} from "./index.js";

describe("timer formatting and calculations", () => {
  it("computes elapsed ms accurately and clamps negative values", () => {
    const start = "2026-12-29T10:00:00.000Z";
    const end = "2026-12-29T10:15:30.000Z";
    expect(getElapsedMs(start, end)).toBe(930_000);
    expect(getElapsedMs(end, start)).toBe(0);
  });

  it("formats HH:MM:SS clock strings cleanly", () => {
    expect(formatTimerClock(0)).toBe("00:00:00");
    expect(formatTimerClock(65_000)).toBe("00:01:05");
    expect(formatTimerClock(3_723_000)).toBe("01:02:03");
  });

  it("formats compact duration strings", () => {
    expect(formatDurationCompact(42_000)).toBe("42s");
    expect(formatDurationCompact(18 * 60_000)).toBe("18m");
    expect(formatDurationCompact(2 * 3_600_000)).toBe("2h");
    expect(formatDurationCompact(84 * 60_000)).toBe("1h 24m");
  });

  it("formats local date keys in a specific IANA timezone", () => {
    // 2026-12-30T01:30:00Z is still 2026-12-29 in America/New_York (UTC-5)
    expect(getLocalDateKey("2026-12-30T01:30:00.000Z", "America/New_York")).toBe(
      "2026-12-29"
    );
    expect(getLocalDateKey("2026-12-30T01:30:00.000Z", "UTC")).toBe("2026-12-30");
  });

  it("validates focus quality bounds on stop payload", () => {
    expect(StopSessionSchema.safeParse({ focusQuality: 5 }).success).toBe(true);
    expect(StopSessionSchema.safeParse({ focusQuality: 0 }).success).toBe(false);
    expect(StopSessionSchema.safeParse({ focusQuality: 6 }).success).toBe(false);
  });

  it("includes default categories with a Time-Leak category and formats target minutes", () => {
    expect(DEFAULT_CATEGORIES.some((c) => c.kind === "leak")).toBe(true);
    expect(DEFAULT_CATEGORIES.some((c) => c.name === "Professional")).toBe(true);
    expect(formatTargetMinutes(45)).toBe("45m");
    expect(formatTargetMinutes(60)).toBe("1h");
    expect(formatTargetMinutes(90)).toBe("1h 30m");
  });

  it("validates planned task creation payloads", () => {
    expect(
      CreatePlannedTaskSchema.safeParse({ title: "Ship API", priority: "high", targetMinutes: 90 })
        .success
    ).toBe(true);
    expect(
      CreatePlannedTaskSchema.safeParse({ title: "", priority: "high" }).success
    ).toBe(false);
    expect(
      CreatePlannedTaskSchema.safeParse({ title: "Short", targetMinutes: 2 }).success
    ).toBe(false);
  });
});
