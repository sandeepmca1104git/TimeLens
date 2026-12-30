import type {
  AuthResponseDto,
  CategoryDto,
  CreateCategoryInput,
  CreatePlannedTaskInput,
  HealthResponseDto,
  LoginInput,
  PlannedTaskDto,
  RegisterInput,
  StartSessionInput,
  StopSessionInput,
  TimeSessionDto,
  UpdateActiveSessionInput,
  UpdateCategoryInput,
  UpdatePlannedTaskInput,
  UpdatePreferencesInput,
  UpdateSessionInput,
  UserDto,
} from "@timelens/shared";

const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? "").replace(/\/$/, "");

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function makeIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

async function request<T>(
  path: string,
  options: RequestInit & { idempotencyKey?: string } = {}
): Promise<T> {
  const { idempotencyKey, headers, ...rest } = options;
  const mergedHeaders = new Headers(headers);
  if (rest.body !== undefined && !mergedHeaders.has("Content-Type")) {
    mergedHeaders.set("Content-Type", "application/json");
  }
  if (idempotencyKey) {
    mergedHeaders.set("Idempotency-Key", idempotencyKey);
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...rest,
    headers: mergedHeaders,
    credentials: "include",
  });

  if (!res.ok) {
    let code = "REQUEST_FAILED";
    let message = `Request failed (${res.status})`;
    let details: unknown;
    try {
      const payload = (await res.json()) as {
        error?: { code?: string; message?: string; details?: unknown };
      };
      if (payload.error) {
        code = payload.error.code ?? code;
        message = payload.error.message ?? message;
        details = payload.error.details;
      }
    } catch {
      // Ignore non-JSON error bodies
    }
    throw new ApiError(res.status, code, message, details);
  }

  return (await res.json()) as T;
}

export const api = {
  health: () => request<HealthResponseDto>("/api/health"),

  register: (input: RegisterInput) =>
    request<AuthResponseDto>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify(input),
    }),

  login: (input: LoginInput) =>
    request<AuthResponseDto>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(input),
    }),

  logout: () => request<{ ok: true }>("/api/auth/logout", { method: "POST" }),

  me: () => request<{ user: UserDto }>("/api/auth/me"),

  updatePreferences: (input: UpdatePreferencesInput) =>
    request<{ user: UserDto }>("/api/auth/preferences", {
      method: "PATCH",
      body: JSON.stringify(input),
    }),

  // Categories (Phase 2)
  listCategories: () => request<{ categories: CategoryDto[] }>("/api/categories"),

  createCategory: (input: CreateCategoryInput) =>
    request<{ category: CategoryDto }>("/api/categories", {
      method: "POST",
      body: JSON.stringify(input),
    }),

  updateCategory: (categoryId: string, input: UpdateCategoryInput) =>
    request<{ category: CategoryDto }>(`/api/categories/${categoryId}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    }),

  archiveCategory: (categoryId: string) =>
    request<{ category: CategoryDto }>(`/api/categories/${categoryId}`, {
      method: "DELETE",
    }),

  // Planned Tasks (Phase 2)
  listPlannedTasks: (date?: string) =>
    request<{ tasks: PlannedTaskDto[] }>(
      date ? `/api/plans?date=${encodeURIComponent(date)}` : "/api/plans"
    ),

  createPlannedTask: (input: CreatePlannedTaskInput) =>
    request<{ task: PlannedTaskDto }>("/api/plans", {
      method: "POST",
      body: JSON.stringify(input),
    }),

  updatePlannedTask: (taskId: string, input: UpdatePlannedTaskInput) =>
    request<{ task: PlannedTaskDto }>(`/api/plans/${taskId}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    }),

  deletePlannedTask: (taskId: string) =>
    request<{ task: PlannedTaskDto }>(`/api/plans/${taskId}`, {
      method: "DELETE",
    }),

  startPlannedTask: (taskId: string, idempotencyKey = makeIdempotencyKey()) =>
    request<{ task: PlannedTaskDto; session: TimeSessionDto }>(`/api/plans/${taskId}/start`, {
      method: "POST",
      idempotencyKey,
    }),

  getActiveSession: () => request<{ session: TimeSessionDto | null }>("/api/sessions/active"),

  startSession: (input: StartSessionInput, idempotencyKey = makeIdempotencyKey()) =>
    request<{ session: TimeSessionDto }>("/api/sessions/start", {
      method: "POST",
      body: JSON.stringify(input),
      idempotencyKey,
    }),

  updateActiveSession: (input: UpdateActiveSessionInput) =>
    request<{ session: TimeSessionDto }>("/api/sessions/active", {
      method: "PATCH",
      body: JSON.stringify(input),
    }),

  stopSession: (
    sessionId: string,
    input: StopSessionInput,
    idempotencyKey = makeIdempotencyKey()
  ) =>
    request<{ session: TimeSessionDto }>(`/api/sessions/${sessionId}/stop`, {
      method: "POST",
      body: JSON.stringify(input),
      idempotencyKey,
    }),

  listSessions: (limit = 100) =>
    request<{ sessions: TimeSessionDto[] }>(`/api/sessions?limit=${limit}`),

  updateSession: (sessionId: string, input: UpdateSessionInput) =>
    request<{ session: TimeSessionDto }>(`/api/sessions/${sessionId}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    }),

  deleteSession: (sessionId: string) =>
    request<{ session: TimeSessionDto }>(`/api/sessions/${sessionId}`, {
      method: "DELETE",
    }),
};
