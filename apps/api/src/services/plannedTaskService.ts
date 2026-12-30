import crypto from "node:crypto";
import {
  getLocalDateKey,
  type CreatePlannedTaskInput,
  type ListPlannedTasksQuery,
  type PlannedTaskDto,
  type TimeSessionDto,
  type UpdatePlannedTaskInput,
} from "@timelens/shared";
import { AppError } from "../errors.js";
import type { TimeLensRepository } from "../repositories/types.js";
import type { SessionService } from "./sessionService.js";

export class PlannedTaskService {
  constructor(
    private readonly repo: TimeLensRepository,
    private readonly sessionService: SessionService
  ) {}

  async listTasks(userId: string, query: ListPlannedTasksQuery): Promise<PlannedTaskDto[]> {
    return this.repo.listPlannedTasks(userId, {
      date: query.date,
      includeDeleted: query.includeDeleted,
    });
  }

  async createTask(
    userId: string,
    defaultTimezone: string,
    input: CreatePlannedTaskInput
  ): Promise<PlannedTaskDto> {
    if (input.categoryId) {
      const cat = await this.repo.findCategoryById(userId, input.categoryId);
      if (!cat) {
        throw new AppError(400, "INVALID_CATEGORY", "Selected category does not exist.");
      }
    }

    const plannedDate =
      input.plannedDate ?? getLocalDateKey(new Date().toISOString(), defaultTimezone);
    const existing = await this.repo.listPlannedTasks(userId, { date: plannedDate });
    const maxSort = existing.reduce((max, t) => Math.max(max, t.sortOrder), 0);

    return this.repo.createPlannedTask({
      id: input.id ?? crypto.randomUUID(),
      userId,
      title: input.title,
      notes: input.notes ?? "",
      categoryId: input.categoryId ?? null,
      priority: input.priority ?? "medium",
      targetMinutes: input.targetMinutes ?? null,
      plannedDate,
      sortOrder: input.sortOrder ?? maxSort + 10,
    });
  }

  async updateTask(
    userId: string,
    taskId: string,
    input: UpdatePlannedTaskInput
  ): Promise<PlannedTaskDto> {
    if (input.categoryId) {
      const cat = await this.repo.findCategoryById(userId, input.categoryId);
      if (!cat) {
        throw new AppError(400, "INVALID_CATEGORY", "Selected category does not exist.");
      }
    }
    const updated = await this.repo.updatePlannedTask(userId, taskId, input);
    if (!updated) {
      throw new AppError(404, "TASK_NOT_FOUND", "Planned task not found.");
    }
    return updated;
  }

  async deleteTask(userId: string, taskId: string): Promise<PlannedTaskDto> {
    const deleted = await this.repo.softDeletePlannedTask(userId, taskId);
    if (!deleted) {
      throw new AppError(404, "TASK_NOT_FOUND", "Planned task not found.");
    }
    return deleted;
  }

  /**
   * One-click Start from any planned task: launches the active timer pre-filled with
   * title, category, priority, and plannedTaskId, and marks the task in_progress.
   */
  async startTask(
    userId: string,
    defaultTimezone: string,
    taskId: string,
    idempotencyKey?: string
  ): Promise<{ task: PlannedTaskDto; session: TimeSessionDto }> {
    const task = await this.repo.findPlannedTaskById(userId, taskId);
    if (!task) {
      throw new AppError(404, "TASK_NOT_FOUND", "Planned task not found.");
    }

    const { session } = await this.sessionService.startSession(
      userId,
      defaultTimezone,
      {
        activityName: task.title,
        notes: task.notes,
        categoryId: task.categoryId,
        priority: task.priority,
        plannedTaskId: task.id,
        timezone: defaultTimezone,
        source: "web",
      },
      idempotencyKey
    );

    const updatedTask =
      task.status === "done"
        ? task
        : ((await this.repo.updatePlannedTask(userId, task.id, { status: "in_progress" })) ?? task);

    return { task: updatedTask, session };
  }
}
