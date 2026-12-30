import crypto from "node:crypto";
import type {
  ListSessionsQuery,
  StartSessionInput,
  StopSessionInput,
  TimeSessionDto,
  UpdateActiveSessionInput,
  UpdateSessionInput,
} from "@timelens/shared";
import { AppError } from "../errors.js";
import type { TimeLensRepository } from "../repositories/types.js";

export class SessionService {
  constructor(private readonly repo: TimeLensRepository) {}

  async getActiveSession(userId: string): Promise<TimeSessionDto | null> {
    return this.repo.findActiveSession(userId);
  }

  async startSession(
    userId: string,
    defaultTimezone: string,
    input: StartSessionInput,
    idempotencyKey?: string
  ): Promise<{ session: TimeSessionDto; statusCode: number }> {
    if (idempotencyKey) {
      const cached = await this.repo.getIdempotencyRecord(userId, idempotencyKey);
      if (cached) {
        return {
          session: cached.responseBody as TimeSessionDto,
          statusCode: cached.statusCode,
        };
      }
    }

    const session = await this.repo.createSession({
      id: input.id ?? crypto.randomUUID(),
      userId,
      activityName: input.activityName ?? "",
      notes: input.notes ?? "",
      categoryId: input.categoryId ?? null,
      plannedTaskId: input.plannedTaskId ?? null,
      priority: input.priority ?? null,
      startedAt: input.startedAt ?? new Date().toISOString(),
      timezone: input.timezone ?? defaultTimezone,
      source: input.source ?? "web",
    });

    if (idempotencyKey) {
      await this.repo.saveIdempotencyRecord(
        userId,
        idempotencyKey,
        "POST",
        "/api/sessions/start",
        201,
        session
      );
    }

    return { session, statusCode: 201 };
  }

  async updateActiveSession(
    userId: string,
    input: UpdateActiveSessionInput
  ): Promise<TimeSessionDto> {
    const active = await this.repo.findActiveSession(userId);
    if (!active) {
      throw new AppError(404, "NO_ACTIVE_SESSION", "No active timer is currently running.");
    }
    const updated = await this.repo.updateSession(userId, active.id, input);
    if (!updated) {
      throw new AppError(404, "NO_ACTIVE_SESSION", "No active timer is currently running.");
    }
    return updated;
  }

  async stopSession(
    userId: string,
    sessionId: string,
    input: StopSessionInput,
    idempotencyKey?: string
  ): Promise<{ session: TimeSessionDto; statusCode: number }> {
    if (idempotencyKey) {
      const cached = await this.repo.getIdempotencyRecord(userId, idempotencyKey);
      if (cached) {
        return {
          session: cached.responseBody as TimeSessionDto,
          statusCode: cached.statusCode,
        };
      }
    }

    const existing = await this.repo.findSessionById(userId, sessionId);
    if (!existing) {
      throw new AppError(404, "SESSION_NOT_FOUND", "Session not found.");
    }
    if (existing.endedAt !== null) {
      return { session: existing, statusCode: 200 };
    }

    const candidateName =
      input.activityName !== undefined ? input.activityName.trim() : existing.activityName.trim();
    const resolvedName = candidateName || "Untitled Session";

    const updated = await this.repo.updateSession(userId, sessionId, {
      activityName: resolvedName,
      notes: input.notes !== undefined ? input.notes : existing.notes,
      focusQuality: input.focusQuality !== undefined ? input.focusQuality : existing.focusQuality,
      energyMood: input.energyMood !== undefined ? input.energyMood : existing.energyMood,
      priority: input.priority !== undefined ? input.priority : existing.priority,
      categoryId: input.categoryId !== undefined ? input.categoryId : existing.categoryId,
      endedAt: input.endedAt ?? new Date().toISOString(),
    });

    if (!updated) {
      throw new AppError(404, "SESSION_NOT_FOUND", "Session not found.");
    }

    if (idempotencyKey) {
      await this.repo.saveIdempotencyRecord(
        userId,
        idempotencyKey,
        "POST",
        `/api/sessions/${sessionId}/stop`,
        200,
        updated
      );
    }

    return { session: updated, statusCode: 200 };
  }

  async updateSession(
    userId: string,
    sessionId: string,
    input: UpdateSessionInput
  ): Promise<TimeSessionDto> {
    const updated = await this.repo.updateSession(userId, sessionId, input);
    if (!updated) {
      throw new AppError(404, "SESSION_NOT_FOUND", "Session not found.");
    }
    return updated;
  }

  async deleteSession(userId: string, sessionId: string): Promise<TimeSessionDto> {
    const deleted = await this.repo.softDeleteSession(userId, sessionId);
    if (!deleted) {
      throw new AppError(404, "SESSION_NOT_FOUND", "Session not found.");
    }
    return deleted;
  }

  async listSessions(userId: string, query: ListSessionsQuery): Promise<TimeSessionDto[]> {
    return this.repo.listSessions(userId, {
      limit: query.limit,
      updatedSince: query.updatedSince,
      includeDeleted: query.includeDeleted,
    });
  }
}
