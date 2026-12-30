import type {
  CategoryDto,
  CategoryKind,
  ColorToken,
  EnergyMood,
  PlannedTaskDto,
  Priority,
  SessionSource,
  TaskStatus,
  ThemeId,
  TimeSessionDto,
  UserDto,
} from "@timelens/shared";

export interface StoredUser extends UserDto {
  passwordHash: string;
}

export interface CreateUserParams {
  id: string;
  email: string;
  passwordHash: string;
  displayName: string;
  timezone: string;
  theme: ThemeId;
}

export interface UpdateUserParams {
  displayName?: string;
  timezone?: string;
  theme?: ThemeId;
}

export interface CreateCategoryParams {
  id: string;
  userId: string;
  name: string;
  kind: CategoryKind;
  colorToken: ColorToken;
  isDefault: boolean;
  sortOrder: number;
}

export interface UpdateCategoryParams {
  name?: string;
  kind?: CategoryKind;
  colorToken?: ColorToken;
  sortOrder?: number;
}

export interface CreatePlannedTaskParams {
  id: string;
  userId: string;
  title: string;
  notes: string;
  categoryId: string | null;
  priority: Priority;
  targetMinutes: number | null;
  plannedDate: string;
  sortOrder: number;
}

export interface UpdatePlannedTaskParams {
  title?: string;
  notes?: string;
  categoryId?: string | null;
  priority?: Priority;
  targetMinutes?: number | null;
  plannedDate?: string;
  status?: TaskStatus;
  sortOrder?: number;
}

export interface CreateSessionParams {
  id: string;
  userId: string;
  activityName: string;
  notes: string;
  categoryId: string | null;
  plannedTaskId: string | null;
  priority: Priority | null;
  startedAt: string;
  timezone: string;
  source: SessionSource;
}

export interface UpdateSessionParams {
  activityName?: string;
  notes?: string;
  priority?: Priority | null;
  categoryId?: string | null;
  focusQuality?: number | null;
  energyMood?: EnergyMood | null;
  endedAt?: string | null;
}

export interface IdempotencyRecord {
  statusCode: number;
  responseBody: unknown;
}

export interface TimeLensRepository {
  readonly kind: "postgres" | "dev-json";
  init(): Promise<void>;
  close(): Promise<void>;

  // Users
  findUserByEmail(email: string): Promise<StoredUser | null>;
  findUserById(id: string): Promise<StoredUser | null>;
  createUser(params: CreateUserParams): Promise<StoredUser>;
  updateUser(id: string, params: UpdateUserParams): Promise<StoredUser | null>;

  // Categories (Phase 2)
  listCategories(userId: string, includeArchived?: boolean): Promise<CategoryDto[]>;
  findCategoryById(userId: string, categoryId: string): Promise<CategoryDto | null>;
  createCategory(params: CreateCategoryParams): Promise<CategoryDto>;
  updateCategory(
    userId: string,
    categoryId: string,
    params: UpdateCategoryParams
  ): Promise<CategoryDto | null>;
  archiveCategory(userId: string, categoryId: string): Promise<CategoryDto | null>;

  // Planned Tasks (Phase 2)
  listPlannedTasks(
    userId: string,
    options: { date?: string; includeDeleted?: boolean }
  ): Promise<PlannedTaskDto[]>;
  findPlannedTaskById(userId: string, taskId: string): Promise<PlannedTaskDto | null>;
  createPlannedTask(params: CreatePlannedTaskParams): Promise<PlannedTaskDto>;
  updatePlannedTask(
    userId: string,
    taskId: string,
    params: UpdatePlannedTaskParams
  ): Promise<PlannedTaskDto | null>;
  softDeletePlannedTask(userId: string, taskId: string): Promise<PlannedTaskDto | null>;

  // Time Sessions
  findActiveSession(userId: string): Promise<TimeSessionDto | null>;
  findSessionById(userId: string, sessionId: string): Promise<TimeSessionDto | null>;
  createSession(params: CreateSessionParams): Promise<TimeSessionDto>;
  updateSession(
    userId: string,
    sessionId: string,
    params: UpdateSessionParams
  ): Promise<TimeSessionDto | null>;
  softDeleteSession(userId: string, sessionId: string): Promise<TimeSessionDto | null>;
  listSessions(
    userId: string,
    options: { limit: number; updatedSince?: string; includeDeleted?: boolean }
  ): Promise<TimeSessionDto[]>;

  // Idempotency
  getIdempotencyRecord(userId: string, key: string): Promise<IdempotencyRecord | null>;
  saveIdempotencyRecord(
    userId: string,
    key: string,
    method: string,
    path: string,
    statusCode: number,
    responseBody: unknown
  ): Promise<void>;
}
