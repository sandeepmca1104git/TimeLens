import { z } from "zod";

export const THEMES = ["crisp-focus", "deep-slate", "warm-paper"] as const;
export type ThemeId = (typeof THEMES)[number];

export const THEME_META: Record<
  ThemeId,
  { label: string; description: string; swatch: [string, string, string] }
> = {
  "crisp-focus": {
    label: "Crisp Focus",
    description: "Bright alabaster & indigo",
    swatch: ["#f8fafc", "#4f46e5", "#0f172a"],
  },
  "deep-slate": {
    label: "Deep Slate",
    description: "Calm dark charcoal & mist blue",
    swatch: ["#0f172a", "#6366f1", "#e2e8f0"],
  },
  "warm-paper": {
    label: "Warm Paper",
    description: "Soft ivory & terracotta",
    swatch: ["#faf6ef", "#c2410c", "#292524"],
  },
};

export const ENERGY_MOODS = [
  "energized",
  "focused",
  "neutral",
  "tired",
  "drained",
  "scattered",
] as const;
export type EnergyMood = (typeof ENERGY_MOODS)[number];

export const ENERGY_MOOD_META: Record<
  EnergyMood,
  { label: string; polarity: "positive" | "neutral" | "negative" }
> = {
  energized: { label: "Energized", polarity: "positive" },
  focused: { label: "Focused", polarity: "positive" },
  neutral: { label: "Neutral", polarity: "neutral" },
  tired: { label: "Tired", polarity: "negative" },
  drained: { label: "Drained", polarity: "negative" },
  scattered: { label: "Scattered", polarity: "negative" },
};

export const PRIORITIES = ["high", "medium", "low"] as const;
export type Priority = (typeof PRIORITIES)[number];

export const SESSION_SOURCES = [
  "web",
  "android",
  "ios",
  "pomodoro",
  "countdown",
] as const;
export type SessionSource = (typeof SESSION_SOURCES)[number];

export const FocusQualitySchema = z.number().int().min(1).max(5);
export const ThemeSchema = z.enum(THEMES);
export const EnergyMoodSchema = z.enum(ENERGY_MOODS);
export const PrioritySchema = z.enum(PRIORITIES);
export const SessionSourceSchema = z.enum(SESSION_SOURCES);

export const UuidSchema = z.string().uuid();

export const TimezoneSchema = z
  .string()
  .min(1)
  .max(100)
  .refine(
    (tz) => {
      try {
        Intl.DateTimeFormat(undefined, { timeZone: tz });
        return true;
      } catch {
        return false;
      }
    },
    { message: "Invalid IANA timezone identifier" }
  );

export const RegisterSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(255),
  password: z.string().min(8, "Password must be at least 8 characters").max(128),
  displayName: z.string().trim().min(1, "Name is required").max(80),
  timezone: TimezoneSchema.default("UTC"),
  theme: ThemeSchema.default("crisp-focus"),
});
export type RegisterInput = z.input<typeof RegisterSchema>;

export const LoginSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(255),
  password: z.string().min(1).max(128),
});
export type LoginInput = z.infer<typeof LoginSchema>;

export const UpdatePreferencesSchema = z
  .object({
    displayName: z.string().trim().min(1).max(80).optional(),
    timezone: TimezoneSchema.optional(),
    theme: ThemeSchema.optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one preference must be provided",
  });
export type UpdatePreferencesInput = z.infer<typeof UpdatePreferencesSchema>;

export const StartSessionSchema = z.object({
  id: UuidSchema.optional(),
  activityName: z.string().trim().max(160).optional().default(""),
  notes: z.string().trim().max(1000).optional().default(""),
  priority: PrioritySchema.nullable().optional().default(null),
  categoryId: UuidSchema.nullable().optional().default(null),
  timezone: TimezoneSchema.optional(),
  source: SessionSourceSchema.optional().default("web"),
  startedAt: z.string().datetime({ offset: true }).optional(),
});
export type StartSessionInput = z.input<typeof StartSessionSchema>;

export const UpdateActiveSessionSchema = z
  .object({
    activityName: z.string().trim().max(160).optional(),
    notes: z.string().trim().max(1000).optional(),
    priority: PrioritySchema.nullable().optional(),
    categoryId: UuidSchema.nullable().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided",
  });
export type UpdateActiveSessionInput = z.infer<typeof UpdateActiveSessionSchema>;

export const StopSessionSchema = z.object({
  activityName: z.string().trim().max(160).optional(),
  notes: z.string().trim().max(1000).optional(),
  focusQuality: FocusQualitySchema.nullable().optional(),
  energyMood: EnergyMoodSchema.nullable().optional(),
  priority: PrioritySchema.nullable().optional(),
  endedAt: z.string().datetime({ offset: true }).optional(),
});
export type StopSessionInput = z.infer<typeof StopSessionSchema>;

export const UpdateSessionSchema = z
  .object({
    activityName: z.string().trim().min(1, "Activity name cannot be empty").max(160).optional(),
    notes: z.string().trim().max(1000).optional(),
    focusQuality: FocusQualitySchema.nullable().optional(),
    energyMood: EnergyMoodSchema.nullable().optional(),
    priority: PrioritySchema.nullable().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided",
  });
export type UpdateSessionInput = z.infer<typeof UpdateSessionSchema>;

export const ListSessionsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).optional().default(50),
  updatedSince: z.string().datetime({ offset: true }).optional(),
  includeDeleted: z
    .union([z.literal("true"), z.literal("false"), z.boolean()])
    .optional()
    .transform((v) => v === true || v === "true"),
});
export type ListSessionsQuery = z.infer<typeof ListSessionsQuerySchema>;

export interface UserDto {
  id: string;
  email: string;
  displayName: string;
  timezone: string;
  theme: ThemeId;
  createdAt: string;
  updatedAt: string;
}

export interface TimeSessionDto {
  id: string;
  userId: string;
  activityName: string;
  notes: string;
  categoryId: string | null;
  priority: Priority | null;
  startedAt: string;
  endedAt: string | null;
  timezone: string;
  focusQuality: number | null;
  energyMood: EnergyMood | null;
  source: SessionSource;
  version: number;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface AuthResponseDto {
  user: UserDto;
  token: string;
}

export interface HealthResponseDto {
  status: "ok";
  service: "timelens-api";
  storage: "postgres" | "dev-json";
  timestamp: string;
}

/**
 * Compute elapsed milliseconds using wall-clock timestamps (monotonic display safe).
 */
export function getElapsedMs(
  startedAtIso: string,
  endedAtIso: string | null,
  nowMs: number = Date.now()
): number {
  const start = Date.parse(startedAtIso);
  const end = endedAtIso ? Date.parse(endedAtIso) : nowMs;
  if (Number.isNaN(start) || Number.isNaN(end)) return 0;
  return Math.max(0, end - start);
}

/**
 * Format duration milliseconds as HH:MM:SS for the live timer display.
 */
export function formatTimerClock(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}

/**
 * Format duration milliseconds into a compact human summary (e.g. "1h 24m", "18m", "42s").
 */
export function formatDurationCompact(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  if (totalSeconds < 60) return `${totalSeconds}s`;
  const totalMinutes = Math.floor(totalSeconds / 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) return `${minutes}m`;
  if (minutes === 0) return `${hours}h`;
  return `${hours}h ${minutes}m`;
}

/**
 * Return YYYY-MM-DD for a timestamp formatted in the given IANA timezone.
 */
export function getLocalDateKey(isoTimestamp: string, timezone: string): string {
  const date = new Date(isoTimestamp);
  try {
    const formatter = new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    return formatter.format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

/**
 * Format a timestamp into a human 12/24h local time label (e.g., "09:15 AM").
 */
export function formatLocalTime(isoTimestamp: string, timezone: string): string {
  const date = new Date(isoTimestamp);
  try {
    return new Intl.DateTimeFormat(undefined, {
      timeZone: timezone,
      hour: "numeric",
      minute: "2-digit",
    }).format(date);
  } catch {
    return date.toISOString().slice(11, 16);
  }
}
