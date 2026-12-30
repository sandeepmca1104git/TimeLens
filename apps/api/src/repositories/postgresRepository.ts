import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";
import type { TimeSessionDto } from "@timelens/shared";
import { AppError } from "../errors.js";
import type {
  CreateSessionParams,
  CreateUserParams,
  IdempotencyRecord,
  StoredUser,
  TimeLensRepository,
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

interface SessionRow {
  id: string;
  user_id: string;
  activity_name: string;
  notes: string;
  category_id: string | null;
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

function mapSession(row: SessionRow): TimeSessionDto {
  return {
    id: row.id,
    userId: row.user_id,
    activityName: row.activity_name,
    notes: row.notes,
    categoryId: row.category_id,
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
    const migrationPath = path.resolve(currentDir, "../../db/migrations/0001_init.sql");
    const sql = await fs.readFile(migrationPath, "utf8");
    await this.pool.query(sql);
  }

  async close(): Promise<void> {
    await this.pool.end();
  }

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
          id, user_id, activity_name, notes, category_id, priority, started_at, timezone, source
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        RETURNING *`,
        [
          params.id,
          params.userId,
          params.activityName,
          params.notes,
          params.categoryId,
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
