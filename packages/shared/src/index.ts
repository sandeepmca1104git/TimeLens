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

export const PRIORITY_META: Record<Priority, { label: string; short: string; rank: number }> = {
  high: { label: "High", short: "H", rank: 1 },
  medium: { label: "Medium", short: "M", rank: 2 },
  low: { label: "Low", short: "L", rank: 3 },
};

export const CATEGORY_KINDS = ["productive", "maintenance", "leak"] as const;
export type CategoryKind = (typeof CATEGORY_KINDS)[number];

export const CATEGORY_KIND_META: Record<CategoryKind, { label: string; description: string }> = {
  productive: { label: "Productive", description: "High-leverage work, growth & health" },
  maintenance: { label: "Maintenance", description: "Routines, reflection & life admin" },
  leak: { label: "Time-Leak", description: "Distractions & low-value drains to track" },
};

export const COLOR_TOKENS = [
  "indigo",
  "emerald",
  "sky",
  "amber",
  "violet",
  "teal",
  "orange",
  "rose",
  "slate",
] as const;
export type ColorToken = (typeof COLOR_TOKENS)[number];

export const COLOR_TOKEN_META: Record<ColorToken, { label: string; hex: string }> = {
  indigo: { label: "Indigo", hex: "#4f46e5" },
  emerald: { label: "Emerald", hex: "#059669" },
  sky: { label: "Sky", hex: "#0284c7" },
  amber: { label: "Amber", hex: "#d97706" },
  violet: { label: "Violet", hex: "#7c3aed" },
  teal: { label: "Teal", hex: "#0d9488" },
  orange: { label: "Orange", hex: "#ea580c" },
  rose: { label: "Rose", hex: "#e11d48" },
  slate: { label: "Slate", hex: "#64748b" },
};

export interface DefaultCategoryTemplate {
  name: string;
  kind: CategoryKind;
  colorToken: ColorToken;
  sortOrder: number;
}

/**
 * Default categories seeded idempotently for every new (and existing Phase 1) user.
 * Note: "Professional" is intentionally decoupled from Priority (H/M/L).
 */
export const DEFAULT_CATEGORIES: readonly DefaultCategoryTemplate[] = [
  { name: "Professional", kind: "productive", colorToken: "indigo", sortOrder: 10 },
  { name: "Health", kind: "productive", colorToken: "emerald", sortOrder: 20 },
  { name: "Studies", kind: "productive", colorToken: "sky", sortOrder: 30 },
  { name: "Wisdom", kind: "maintenance", colorToken: "amber", sortOrder: 40 },
  { name: "New Learning", kind: "productive", colorToken: "violet", sortOrder: 50 },
  { name: "Earning", kind: "productive", colorToken: "teal", sortOrder: 60 },
  { name: "Side Hustle", kind: "productive", colorToken: "orange", sortOrder: 70 },
  { name: "Time-Leak / Distraction", kind: "leak", colorToken: "rose", sortOrder: 80 },
];

export const TASK_STATUSES = ["todo", "in_progress", "done", "skipped"] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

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
export const CategoryKindSchema = z.enum(CATEGORY_KINDS);
export const ColorTokenSchema = z.enum(COLOR_TOKENS);
export const TaskStatusSchema = z.enum(TASK_STATUSES);
export const SessionSourceSchema = z.enum(SESSION_SOURCES);

export const UuidSchema = z.string().uuid();
export const LocalDateKeySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Expected YYYY-MM-DD");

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

// --- Auth Schemas ---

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

// --- Category Schemas (Phase 2) ---

export const CreateCategorySchema = z.object({
  id: UuidSchema.optional(),
  name: z.string().trim().min(1, "Category name is required").max(60),
  kind: CategoryKindSchema.default("productive"),
  colorToken: ColorTokenSchema.default("indigo"),
  sortOrder: z.number().int().min(0).max(10_000).optional(),
});
export type CreateCategoryInput = z.input<typeof CreateCategorySchema>;

export const UpdateCategorySchema = z
  .object({
    name: z.string().trim().min(1, "Category name cannot be empty").max(60).optional(),
    kind: CategoryKindSchema.optional(),
    colorToken: ColorTokenSchema.optional(),
    sortOrder: z.number().int().min(0).max(10_000).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided",
  });
export type UpdateCategoryInput = z.infer<typeof UpdateCategorySchema>;

// --- Planned Task Schemas (Phase 2) ---

export const CreatePlannedTaskSchema = z.object({
  id: UuidSchema.optional(),
  title: z.string().trim().min(1, "Task title is required").max(160),
  notes: z.string().trim().max(1000).optional().default(""),
  categoryId: UuidSchema.nullable().optional().default(null),
  priority: PrioritySchema.default("medium"),
  targetMinutes: z.number().int().min(5).max(1440).nullable().optional().default(null),
  plannedDate: LocalDateKeySchema.optional(),
  sortOrder: z.number().int().min(0).max(10_000).optional(),
});
export type CreatePlannedTaskInput = z.input<typeof CreatePlannedTaskSchema>;

export const UpdatePlannedTaskSchema = z
  .object({
    title: z.string().trim().min(1, "Task title cannot be empty").max(160).optional(),
    notes: z.string().trim().max(1000).optional(),
    categoryId: UuidSchema.nullable().optional(),
    priority: PrioritySchema.optional(),
    targetMinutes: z.number().int().min(5).max(1440).nullable().optional(),
    plannedDate: LocalDateKeySchema.optional(),
    status: TaskStatusSchema.optional(),
    sortOrder: z.number().int().min(0).max(10_000).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided",
  });
export type UpdatePlannedTaskInput = z.infer<typeof UpdatePlannedTaskSchema>;

export const ListPlannedTasksQuerySchema = z.object({
  date: LocalDateKeySchema.optional(),
  includeDeleted: z
    .union([z.literal("true"), z.literal("false"), z.boolean()])
    .optional()
    .transform((v) => v === true || v === "true"),
});
export type ListPlannedTasksQuery = z.infer<typeof ListPlannedTasksQuerySchema>;

// --- Session Schemas ---

export const StartSessionSchema = z.object({
  id: UuidSchema.optional(),
  activityName: z.string().trim().max(160).optional().default(""),
  notes: z.string().trim().max(1000).optional().default(""),
  priority: PrioritySchema.nullable().optional().default(null),
  categoryId: UuidSchema.nullable().optional().default(null),
  plannedTaskId: UuidSchema.nullable().optional().default(null),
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
  categoryId: UuidSchema.nullable().optional(),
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
    categoryId: UuidSchema.nullable().optional(),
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

// --- DTOs ---

export interface UserDto {
  id: string;
  email: string;
  displayName: string;
  timezone: string;
  theme: ThemeId;
  createdAt: string;
  updatedAt: string;
}

export interface CategoryDto {
  id: string;
  userId: string;
  name: string;
  kind: CategoryKind;
  colorToken: ColorToken;
  isDefault: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
  archivedAt: string | null;
}

export interface PlannedTaskDto {
  id: string;
  userId: string;
  title: string;
  notes: string;
  categoryId: string | null;
  priority: Priority;
  targetMinutes: number | null;
  plannedDate: string;
  status: TaskStatus;
  sortOrder: number;
  version: number;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface TimeSessionDto {
  id: string;
  userId: string;
  activityName: string;
  notes: string;
  categoryId: string | null;
  plannedTaskId: string | null;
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
 * Format target minutes compactly (e.g. 90 -> "1h 30m", 45 -> "45m").
 */
export function formatTargetMinutes(minutes: number): string {
  if (minutes < 60) return `${minutes}m`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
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

export {
  addDaysToDateKey,
  aggregateDailyTotals,
  computeStreak,
  splitSessionByLocalDay,
  type DailySlice,
  type StreakSummary,
} from "./analytics.js";
