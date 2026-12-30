import fs from "node:fs/promises";
import path from "node:path";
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

interface DevStoreShape {
  users: StoredUser[];
  sessions: TimeSessionDto[];
  idempotency: Record<string, IdempotencyRecord & { method: string; path: string; createdAt: string }>;
}

const EMPTY_STORE: DevStoreShape = {
  users: [],
  sessions: [],
  idempotency: {},
};

/**
 * Zero-dependency atomic JSON file store for local development when DATABASE_URL is unset.
 * Mirrors the exact invariants enforced by the production PostgreSQL schema.
 */
export class DevJsonRepository implements TimeLensRepository {
  public readonly kind = "dev-json" as const;
  private readonly filePath: string;
  private data: DevStoreShape = structuredClone(EMPTY_STORE);
  private writeChain: Promise<void> = Promise.resolve();

  constructor(filePath: string) {
    this.filePath = filePath;
  }

  async init(): Promise<void> {
    await fs.mkdir(path.dirname(this.filePath), { recursive: true });
    try {
      const raw = await fs.readFile(this.filePath, "utf8");
      const parsed = JSON.parse(raw) as Partial<DevStoreShape>;
      this.data = {
        users: Array.isArray(parsed.users) ? parsed.users : [],
        sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
        idempotency:
          parsed.idempotency && typeof parsed.idempotency === "object"
            ? parsed.idempotency
            : {},
      };
    } catch {
      this.data = structuredClone(EMPTY_STORE);
      await this.persist();
    }
  }

  async close(): Promise<void> {
    await this.writeChain;
  }

  private async persist(): Promise<void> {
    const snapshot = JSON.stringify(this.data, null, 2);
    this.writeChain = this.writeChain.then(async () => {
      const tmpPath = `${this.filePath}.${process.pid}.tmp`;
      await fs.writeFile(tmpPath, snapshot, "utf8");
      await fs.rename(tmpPath, this.filePath);
    });
    await this.writeChain;
  }

  async findUserByEmail(email: string): Promise<StoredUser | null> {
    const normalized = email.trim().toLowerCase();
    return this.data.users.find((u) => u.email.toLowerCase() === normalized) ?? null;
  }

  async findUserById(id: string): Promise<StoredUser | null> {
    return this.data.users.find((u) => u.id === id) ?? null;
  }

  async createUser(params: CreateUserParams): Promise<StoredUser> {
    const exists = await this.findUserByEmail(params.email);
    if (exists) {
      throw new AppError(409, "EMAIL_EXISTS", "An account with this email already exists.");
    }
    const now = new Date().toISOString();
    const user: StoredUser = {
      id: params.id,
      email: params.email.trim().toLowerCase(),
      passwordHash: params.passwordHash,
      displayName: params.displayName,
      timezone: params.timezone,
      theme: params.theme,
      createdAt: now,
      updatedAt: now,
    };
    this.data.users.push(user);
    await this.persist();
    return structuredClone(user);
  }

  async updateUser(id: string, params: UpdateUserParams): Promise<StoredUser | null> {
    const user = this.data.users.find((u) => u.id === id);
    if (!user) return null;
    if (params.displayName !== undefined) user.displayName = params.displayName;
    if (params.timezone !== undefined) user.timezone = params.timezone;
    if (params.theme !== undefined) user.theme = params.theme;
    user.updatedAt = new Date().toISOString();
    await this.persist();
    return structuredClone(user);
  }

  async findActiveSession(userId: string): Promise<TimeSessionDto | null> {
    const active = this.data.sessions.find(
      (s) => s.userId === userId && s.endedAt === null && s.deletedAt === null
    );
    return active ? structuredClone(active) : null;
  }

  async findSessionById(userId: string, sessionId: string): Promise<TimeSessionDto | null> {
    const found = this.data.sessions.find(
      (s) => s.id === sessionId && s.userId === userId && s.deletedAt === null
    );
    return found ? structuredClone(found) : null;
  }

  async createSession(params: CreateSessionParams): Promise<TimeSessionDto> {
    const existingActive = await this.findActiveSession(params.userId);
    if (existingActive) {
      throw new AppError(
        409,
        "ACTIVE_SESSION_EXISTS",
        "A timer is already running. End or discard it before starting a new one.",
        { activeSession: existingActive }
      );
    }
    const existingId = this.data.sessions.find((s) => s.id === params.id);
    if (existingId) {
      throw new AppError(409, "SESSION_ID_EXISTS", "A session with this ID already exists.");
    }
    const now = new Date().toISOString();
    const session: TimeSessionDto = {
      id: params.id,
      userId: params.userId,
      activityName: params.activityName,
      notes: params.notes,
      categoryId: params.categoryId,
      priority: params.priority,
      startedAt: params.startedAt,
      endedAt: null,
      timezone: params.timezone,
      focusQuality: null,
      energyMood: null,
      source: params.source,
      version: 1,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
    this.data.sessions.push(session);
    await this.persist();
    return structuredClone(session);
  }

  async updateSession(
    userId: string,
    sessionId: string,
    params: UpdateSessionParams
  ): Promise<TimeSessionDto | null> {
    const session = this.data.sessions.find(
      (s) => s.id === sessionId && s.userId === userId && s.deletedAt === null
    );
    if (!session) return null;

    if (params.activityName !== undefined) session.activityName = params.activityName;
    if (params.notes !== undefined) session.notes = params.notes;
    if (params.priority !== undefined) session.priority = params.priority;
    if (params.categoryId !== undefined) session.categoryId = params.categoryId;
    if (params.focusQuality !== undefined) session.focusQuality = params.focusQuality;
    if (params.energyMood !== undefined) session.energyMood = params.energyMood;
    if (params.endedAt !== undefined) {
      if (params.endedAt !== null && Date.parse(params.endedAt) < Date.parse(session.startedAt)) {
        session.endedAt = session.startedAt;
      } else {
        session.endedAt = params.endedAt;
      }
    }
    session.version += 1;
    session.updatedAt = new Date().toISOString();
    await this.persist();
    return structuredClone(session);
  }

  async softDeleteSession(userId: string, sessionId: string): Promise<TimeSessionDto | null> {
    const session = this.data.sessions.find(
      (s) => s.id === sessionId && s.userId === userId && s.deletedAt === null
    );
    if (!session) return null;
    const now = new Date().toISOString();
    session.deletedAt = now;
    session.updatedAt = now;
    session.version += 1;
    await this.persist();
    return structuredClone(session);
  }

  async listSessions(
    userId: string,
    options: { limit: number; updatedSince?: string; includeDeleted?: boolean }
  ): Promise<TimeSessionDto[]> {
    const sinceMs = options.updatedSince ? Date.parse(options.updatedSince) : null;
    return this.data.sessions
      .filter((s) => {
        if (s.userId !== userId) return false;
        if (!options.includeDeleted && s.deletedAt !== null) return false;
        if (s.endedAt === null && !options.updatedSince) return false;
        if (sinceMs !== null && Date.parse(s.updatedAt) <= sinceMs) return false;
        return true;
      })
      .sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt))
      .slice(0, options.limit)
      .map((s) => structuredClone(s));
  }

  async getIdempotencyRecord(userId: string, key: string): Promise<IdempotencyRecord | null> {
    const record = this.data.idempotency[`${userId}:${key}`];
    if (!record) return null;
    return { statusCode: record.statusCode, responseBody: structuredClone(record.responseBody) };
  }

  async saveIdempotencyRecord(
    userId: string,
    key: string,
    method: string,
    reqPath: string,
    statusCode: number,
    responseBody: unknown
  ): Promise<void> {
    this.data.idempotency[`${userId}:${key}`] = {
      method,
      path: reqPath,
      statusCode,
      responseBody: structuredClone(responseBody),
      createdAt: new Date().toISOString(),
    };
    await this.persist();
  }
}
