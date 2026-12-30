import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";
import type { CategoryDto, PlannedTaskDto, TimeSessionDto } from "@timelens/shared";
import { AppError } from "../errors.js";
import type {
  CreateCategoryParams,
  CreatePlannedTaskParams,
  CreateSessionParams,
  CreateUserParams,
  IdempotencyRecord,
  StoredUser,
  TimeLensRepository,
  UpdateCategoryParams,
  UpdatePlannedTaskParams,
  UpdateSessionParams,
  UpdateUserParams,
} from "./types.js";

const { Pool } = pg;

interface UserRow {
  id: string;
  email: string;
  password_hash: string;
  display_name: string;
  timezone: string;
  theme: StoredUser["theme"];
  created_at: Date;
  updated_at: Date;
}

interface CategoryRow {
  id: string;
  user_id: string;
  name: string;
  kind: CategoryDto["kind"];
  color_token: CategoryDto["colorToken"];
  is_default: boolean;
  sort_order: number;
  created_at: Date;
  updated_at: Date;
  archived_at: Date | null;
}

interface PlannedTaskRow {
  id: string;
  user_id: string;
  title: string;
  notes: string;
  category_id: string | null;
  priority: PlannedTaskDto["priority"];
  target_minutes: number | null;
  planned_date: string | Date;
  status: PlannedTaskDto["status"];
  sort_order: number;
  version: number;
  created_at: Date;
  updated_at: Date;
  deleted_at: Date | null;
}

interface SessionRow {
  id: string;
  user_id: string;
  activity_name: string;
  notes: string;
  category_id: string | null;
  planned_task_id: string | null;
  priority: TimeSessionDto["priority"];
  started_at: Date;
  ended_at: Date | null;
  timezone: string;
  focus_quality: number | null;
  energy_mood: TimeSessionDto["energyMood"];
  source: TimeSessionDto["source"];
  version: number;
  created_at: Date;
  updated_at: Date;
  deleted_at: Date | null;
}

function mapUser(row: UserRow): StoredUser {
  return {
    id: row.id,
    email: row.email,
    passwordHash: row.password_hash,
    displayName: row.display_name,
    timezone: row.timezone,
    theme: row.theme,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
}

function mapCategory(row: CategoryRow): CategoryDto {
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    kind: row.kind,
    colorToken: row.color_token,
    isDefault: row.is_default,
    sortOrder: row.sort_order,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
    archivedAt: row.archived_at ? row.archived_at.toISOString() : null,
  };
}

function mapPlannedTask(row: PlannedTaskRow): PlannedTaskDto {
  const plannedDate =
    typeof row.planned_date === "string"
      ? row.planned_date.slice(0, 10)
      : row.planned_date.toISOString().slice(0, 10);
  return {
    id: row.id,
    userId: row.user_id,
    title: row.title,
    notes: row.notes,
    categoryId: row.category_id,
    priority: row.priority,
    targetMinutes: row.target_minutes,
    plannedDate,
    status: row.status,
    sortOrder: row.sort_order,
    version: row.version,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
    deletedAt: row.deleted_at ? row.deleted_at.toISOString() : null,
  };
}

function mapSession(row: SessionRow): TimeSessionDto {
  return {
    id: row.id,
    userId: row.user_id,
    activityName: row.activity_name,
    notes: row.notes,
    categoryId: row.category_id,
    plannedTaskId: row.planned_task_id,
    priority: row.priority,
    startedAt: row.started_at.toISOString(),
    endedAt: row.ended_at ? row.ended_at.toISOString() : null,
    timezone: row.timezone,
    focusQuality: row.focus_quality,
    energyMood: row.energy_mood,
    source: row.source,
    version: row.version,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
    deletedAt: row.deleted_at ? row.deleted_at.toISOString() : null,
  };
}

export class PostgresRepository implements TimeLensRepository {
  public readonly kind = "postgres" as const;
  private readonly pool: pg.Pool;

  constructor(databaseUrl: string) {
    this.pool = new Pool({ connectionString: databaseUrl });
  }

  async init(): Promise<void> {
    const currentDir = path.dirname(fileURLToPath(import.meta.url));
    const migrationsDir = path.resolve(currentDir, "../../db/migrations");
    const entries = await fs.readdir(migrationsDir);
    const sqlFiles = entries.filter((f) => f.endsWith(".sql")).sort();
    for (const file of sqlFiles) {
      const sql = await fs.readFile(path.join(migrationsDir, file), "utf8");
      await this.pool.query(sql);
    }
  }

  async close(): Promise<void> {
    await this.pool.end();
  }

  // --- Users ---

  async findUserByEmail(email: string): Promise<StoredUser | null> {
    const res = await this.pool.query<UserRow>(
      `SELECT * FROM users WHERE LOWER(email) = LOWER($1) AND deleted_at IS NULL LIMIT 1`,
      [email.trim()]
    );
    return res.rows[0] ? mapUser(res.rows[0]) : null;
  }

  async findUserById(id: string): Promise<StoredUser | null> {
    const res = await this.pool.query<UserRow>(
      `SELECT * FROM users WHERE id = $1 AND deleted_at IS NULL LIMIT 1`,
      [id]
    );
    return res.rows[0] ? mapUser(res.rows[0]) : null;
  }

  async createUser(params: CreateUserParams): Promise<StoredUser> {
    try {
      const res = await this.pool.query<UserRow>(
        `INSERT INTO users (id, email, password_hash, display_name, timezone, theme)
         VALUES ($1, LOWER($2), $3, $4, $5, $6)
         RETURNING *`,
        [
          params.id,
          params.email,
          params.passwordHash,
          params.displayName,
          params.timezone,
          params.theme,
        ]
      );
      return mapUser(res.rows[0]);
    } catch (err: unknown) {
      if ((err as { code?: string }).code === "23505") {
        throw new AppError(409, "EMAIL_EXISTS", "An account with this email already exists.");
      }
      throw err;
    }
  }

  async updateUser(id: string, params: UpdateUserParams): Promise<StoredUser | null> {
    const sets: string[] = [];
    const values: unknown[] = [];
    if (params.displayName !== undefined) {
      values.push(params.displayName);
      sets.push(`display_name = $${values.length}`);
    }
    if (params.timezone !== undefined) {
      values.push(params.timezone);
      sets.push(`timezone = $${values.length}`);
    }
    if (params.theme !== undefined) {
      values.push(params.theme);
      sets.push(`theme = $${values.length}`);
    }
    if (sets.length === 0) return this.findUserById(id);
    values.push(id);
    const res = await this.pool.query<UserRow>(
      `UPDATE users SET ${sets.join(", ")}, updated_at = NOW()
       WHERE id = $${values.length} AND deleted_at IS NULL
       RETURNING *`,
      values
    );
    return res.rows[0] ? mapUser(res.rows[0]) : null;
  }

  // --- Categories ---

  async listCategories(userId: string, includeArchived = false): Promise<CategoryDto[]> {
    const archiveClause = includeArchived ? "" : "AND archived_at IS NULL";
    const res = await this.pool.query<CategoryRow>(
      `SELECT * FROM categories
       WHERE user_id = $1 ${archiveClause}
       ORDER BY sort_order ASC, name ASC`,
      [userId]
    );
    return res.rows.map(mapCategory);
  }

  async findCategoryById(userId: string, categoryId: string): Promise<CategoryDto | null> {
    const res = await this.pool.query<CategoryRow>(
      `SELECT * FROM categories
       WHERE id = $1 AND user_id = $2 AND archived_at IS NULL
       LIMIT 1`,
      [categoryId, userId]
    );
    return res.rows[0] ? mapCategory(res.rows[0]) : null;
  }

  async createCategory(params: CreateCategoryParams): Promise<CategoryDto> {
    const res = await this.pool.query<CategoryRow>(
      `INSERT INTO categories (id, user_id, name, kind, color_token, is_default, sort_order)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [
        params.id,
        params.userId,
        params.name.trim(),
        params.kind,
        params.colorToken,
        params.isDefault,
        params.sortOrder,
      ]
    );
    return mapCategory(res.rows[0]);
  }

  async updateCategory(
    userId: string,
    categoryId: string,
    params: UpdateCategoryParams
  ): Promise<CategoryDto | null> {
    const sets: string[] = [];
    const values: unknown[] = [];
    if (params.name !== undefined) {
      values.push(params.name.trim());
      sets.push(`name = $${values.length}`);
    }
    if (params.kind !== undefined) {
      values.push(params.kind);
      sets.push(`kind = $${values.length}`);
    }
    if (params.colorToken !== undefined) {
      values.push(params.colorToken);
      sets.push(`color_token = $${values.length}`);
    }
    if (params.sortOrder !== undefined) {
      values.push(params.sortOrder);
      sets.push(`sort_order = $${values.length}`);
    }
    if (sets.length === 0) return this.findCategoryById(userId, categoryId);
    values.push(categoryId, userId);
    const res = await this.pool.query<CategoryRow>(
      `UPDATE categories
       SET ${sets.join(", ")}, updated_at = NOW()
       WHERE id = $${values.length - 1} AND user_id = $${values.length} AND archived_at IS NULL
       RETURNING *`,
      values
    );
    return res.rows[0] ? mapCategory(res.rows[0]) : null;
  }

  async archiveCategory(userId: string, categoryId: string): Promise<CategoryDto | null> {
    const res = await this.pool.query<CategoryRow>(
      `UPDATE categories
       SET archived_at = NOW(), updated_at = NOW()
       WHERE id = $1 AND user_id = $2 AND archived_at IS NULL
       RETURNING *`,
      [categoryId, userId]
    );
    return res.rows[0] ? mapCategory(res.rows[0]) : null;
  }

  // --- Planned Tasks ---

  async listPlannedTasks(
    userId: string,
    options: { date?: string; includeDeleted?: boolean }
  ): Promise<PlannedTaskDto[]> {
    const conditions = ["user_id = $1"];
    const values: unknown[] = [userId];
    if (!options.includeDeleted) {
      conditions.push("deleted_at IS NULL");
    }
    if (options.date) {
      values.push(options.date);
      conditions.push(`planned_date = $${values.length}::date`);
    }
    const res = await this.pool.query<PlannedTaskRow>(
      `SELECT * FROM planned_tasks
       WHERE ${conditions.join(" AND ")}
       ORDER BY sort_order ASC, created_at ASC`,
      values
    );
    return res.rows.map(mapPlannedTask);
  }

  async findPlannedTaskById(userId: string, taskId: string): Promise<PlannedTaskDto | null> {
    const res = await this.pool.query<PlannedTaskRow>(
      `SELECT * FROM planned_tasks
       WHERE id = $1 AND user_id = $2 AND deleted_at IS NULL
       LIMIT 1`,
      [taskId, userId]
    );
    return res.rows[0] ? mapPlannedTask(res.rows[0]) : null;
  }

  async createPlannedTask(params: CreatePlannedTaskParams): Promise<PlannedTaskDto> {
    const res = await this.pool.query<PlannedTaskRow>(
      `INSERT INTO planned_tasks (
        id, user_id, title, notes, category_id, priority, target_minutes, planned_date, sort_order
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8::date, $9)
      RETURNING *`,
      [
        params.id,
        params.userId,
        params.title.trim(),
        params.notes,
        params.categoryId,
        params.priority,
        params.targetMinutes,
        params.plannedDate,
        params.sortOrder,
      ]
    );
    return mapPlannedTask(res.rows[0]);
  }

  async updatePlannedTask(
    userId: string,
    taskId: string,
    params: UpdatePlannedTaskParams
  ): Promise<PlannedTaskDto | null> {
    const sets: string[] = [];
    const values: unknown[] = [];
    if (params.title !== undefined) {
      values.push(params.title.trim());
      sets.push(`title = $${values.length}`);
    }
    if (params.notes !== undefined) {
      values.push(params.notes);
      sets.push(`notes = $${values.length}`);
    }
    if (params.categoryId !== undefined) {
      values.push(params.categoryId);
      sets.push(`category_id = $${values.length}`);
    }
    if (params.priority !== undefined) {
      values.push(params.priority);
      sets.push(`priority = $${values.length}`);
    }
    if (params.targetMinutes !== undefined) {
      values.push(params.targetMinutes);
      sets.push(`target_minutes = $${values.length}`);
    }
    if (params.plannedDate !== undefined) {
      values.push(params.plannedDate);
      sets.push(`planned_date = $${values.length}::date`);
    }
    if (params.status !== undefined) {
      values.push(params.status);
      sets.push(`status = $${values.length}`);
    }
    if (params.sortOrder !== undefined) {
      values.push(params.sortOrder);
      sets.push(`sort_order = $${values.length}`);
    }
    if (sets.length === 0) return this.findPlannedTaskById(userId, taskId);
    values.push(taskId, userId);
    const res = await this.pool.query<PlannedTaskRow>(
      `UPDATE planned_tasks
       SET ${sets.join(", ")}, version = version + 1, updated_at = NOW()
       WHERE id = $${values.length - 1} AND user_id = $${values.length} AND deleted_at IS NULL
       RETURNING *`,
      values
    );
    return res.rows[0] ? mapPlannedTask(res.rows[0]) : null;
  }

  async softDeletePlannedTask(userId: string, taskId: string): Promise<PlannedTaskDto | null> {
    const res = await this.pool.query<PlannedTaskRow>(
      `UPDATE planned_tasks
       SET deleted_at = NOW(), updated_at = NOW(), version = version + 1
       WHERE id = $1 AND user_id = $2 AND deleted_at IS NULL
       RETURNING *`,
      [taskId, userId]
    );
    return res.rows[0] ? mapPlannedTask(res.rows[0]) : null;
  }

  // --- Sessions ---

  async findActiveSession(userId: string): Promise<TimeSessionDto | null> {
    const res = await this.pool.query<SessionRow>(
      `SELECT * FROM time_sessions
       WHERE user_id = $1 AND ended_at IS NULL AND deleted_at IS NULL
       LIMIT 1`,
      [userId]
    );
    return res.rows[0] ? mapSession(res.rows[0]) : null;
  }

  async findSessionById(userId: string, sessionId: string): Promise<TimeSessionDto | null> {
    const res = await this.pool.query<SessionRow>(
      `SELECT * FROM time_sessions
       WHERE id = $1 AND user_id = $2 AND deleted_at IS NULL
       LIMIT 1`,
      [sessionId, userId]
    );
    return res.rows[0] ? mapSession(res.rows[0]) : null;
  }

  async createSession(params: CreateSessionParams): Promise<TimeSessionDto> {
    try {
      const res = await this.pool.query<SessionRow>(
        `INSERT INTO time_sessions (
          id, user_id, activity_name, notes, category_id, planned_task_id, priority, started_at, timezone, source
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
        RETURNING *`,
        [
          params.id,
          params.userId,
          params.activityName,
          params.notes,
          params.categoryId,
          params.plannedTaskId,
          params.priority,
          params.startedAt,
          params.timezone,
          params.source,
        ]
      );
      return mapSession(res.rows[0]);
    } catch (err: unknown) {
      if ((err as { code?: string }).code === "23505") {
        const activeSession = await this.findActiveSession(params.userId);
        throw new AppError(
          409,
          "ACTIVE_SESSION_EXISTS",
          "A timer is already running. End or discard it before starting a new one.",
          { activeSession }
        );
      }
      throw err;
    }
  }

  async updateSession(
    userId: string,
    sessionId: string,
    params: UpdateSessionParams
  ): Promise<TimeSessionDto | null> {
    const sets: string[] = [];
    const values: unknown[] = [];

    if (params.activityName !== undefined) {
      values.push(params.activityName);
      sets.push(`activity_name = $${values.length}`);
    }
    if (params.notes !== undefined) {
      values.push(params.notes);
      sets.push(`notes = $${values.length}`);
    }
    if (params.priority !== undefined) {
      values.push(params.priority);
      sets.push(`priority = $${values.length}`);
    }
    if (params.categoryId !== undefined) {
      values.push(params.categoryId);
      sets.push(`category_id = $${values.length}`);
    }
    if (params.focusQuality !== undefined) {
      values.push(params.focusQuality);
      sets.push(`focus_quality = $${values.length}`);
    }
    if (params.energyMood !== undefined) {
      values.push(params.energyMood);
      sets.push(`energy_mood = $${values.length}`);
    }
    if (params.endedAt !== undefined) {
      values.push(params.endedAt);
      sets.push(`ended_at = GREATEST(started_at, $${values.length}::timestamptz)`);
    }

    if (sets.length === 0) return this.findSessionById(userId, sessionId);

    values.push(sessionId, userId);
    const res = await this.pool.query<SessionRow>(
      `UPDATE time_sessions
       SET ${sets.join(", ")}, version = version + 1, updated_at = NOW()
       WHERE id = $${values.length - 1} AND user_id = $${values.length} AND deleted_at IS NULL
       RETURNING *`,
      values
    );
    return res.rows[0] ? mapSession(res.rows[0]) : null;
  }

  async softDeleteSession(userId: string, sessionId: string): Promise<TimeSessionDto | null> {
    const res = await this.pool.query<SessionRow>(
      `UPDATE time_sessions
       SET deleted_at = NOW(), updated_at = NOW(), version = version + 1
       WHERE id = $1 AND user_id = $2 AND deleted_at IS NULL
       RETURNING *`,
      [sessionId, userId]
    );
    return res.rows[0] ? mapSession(res.rows[0]) : null;
  }

  async listSessions(
    userId: string,
    options: { limit: number; updatedSince?: string; includeDeleted?: boolean }
  ): Promise<TimeSessionDto[]> {
    const conditions = ["user_id = $1"];
    const values: unknown[] = [userId];

    if (!options.includeDeleted) {
      conditions.push("deleted_at IS NULL");
    }
    if (!options.updatedSince) {
      conditions.push("ended_at IS NOT NULL");
    } else {
      values.push(options.updatedSince);
      conditions.push(`updated_at > $${values.length}::timestamptz`);
    }

    values.push(options.limit);
    const res = await this.pool.query<SessionRow>(
      `SELECT * FROM time_sessions
       WHERE ${conditions.join(" AND ")}
       ORDER BY started_at DESC
       LIMIT $${values.length}`,
      values
    );
    return res.rows.map(mapSession);
  }

  async getIdempotencyRecord(userId: string, key: string): Promise<IdempotencyRecord | null> {
    const res = await this.pool.query<{ status_code: number; response_body: unknown }>(
      `SELECT status_code, response_body FROM idempotency_keys WHERE user_id = $1 AND key = $2 LIMIT 1`,
      [userId, key]
    );
    if (!res.rows[0]) return null;
    return {
      statusCode: res.rows[0].status_code,
      responseBody: res.rows[0].response_body,
    };
  }

  async saveIdempotencyRecord(
    userId: string,
    key: string,
    method: string,
    reqPath: string,
    statusCode: number,
    responseBody: unknown
  ): Promise<void> {
    await this.pool.query(
      `INSERT INTO idempotency_keys (user_id, key, method, path, status_code, response_body)
       VALUES ($1, $2, $3, $4, $5, $6::jsonb)
       ON CONFLICT (user_id, key) DO NOTHING`,
      [userId, key, method, reqPath, statusCode, JSON.stringify(responseBody)]
    );
  }
}
