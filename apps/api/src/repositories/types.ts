import type {
  EnergyMood,
  Priority,
  SessionSource,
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

export interface CreateSessionParams {
  id: string;
  userId: string;
  activityName: string;
  notes: string;
  categoryId: string | null;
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

  findUserByEmail(email: string): Promise<StoredUser | null>;
  findUserById(id: string): Promise<StoredUser | null>;
  createUser(params: CreateUserParams): Promise<StoredUser>;
  updateUser(id: string, params: UpdateUserParams): Promise<StoredUser | null>;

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
