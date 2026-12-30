import cookie from "@fastify/cookie";
import cors from "@fastify/cors";
import Fastify, { type FastifyInstance, type FastifyReply, type FastifyRequest } from "fastify";
import {
  CreateCategorySchema,
  CreatePlannedTaskSchema,
  ListPlannedTasksQuerySchema,
  ListSessionsQuerySchema,
  LoginSchema,
  RegisterSchema,
  StartSessionSchema,
  StopSessionSchema,
  UpdateActiveSessionSchema,
  UpdateCategorySchema,
  UpdatePlannedTaskSchema,
  UpdatePreferencesSchema,
  UpdateSessionSchema,
  UuidSchema,
  type HealthResponseDto,
} from "@timelens/shared";
import type { z } from "zod";
import type { AppConfig } from "./config.js";
import { AppError } from "./errors.js";
import type { TimeLensRepository } from "./repositories/types.js";
import { verifyToken } from "./security.js";
import { AuthService } from "./services/authService.js";
import { CategoryService } from "./services/categoryService.js";
import { PlannedTaskService } from "./services/plannedTaskService.js";
import { SessionService } from "./services/sessionService.js";

declare module "fastify" {
  interface FastifyRequest {
    authUserId?: string;
    authUserTimezone?: string;
  }
}

function parseOrThrow<T extends z.ZodTypeAny>(schema: T, value: unknown): z.infer<T> {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw new AppError(400, "VALIDATION_ERROR", result.error.issues[0]?.message ?? "Invalid input", {
      issues: result.error.issues,
    });
  }
  return result.data;
}

function extractIdempotencyKey(request: FastifyRequest): string | undefined {
  const raw = request.headers["idempotency-key"];
  if (typeof raw !== "string") return undefined;
  const trimmed = raw.trim();
  return trimmed.length > 0 && trimmed.length <= 128 ? trimmed : undefined;
}

export async function buildServer(
  config: AppConfig,
  repo: TimeLensRepository
): Promise<FastifyInstance> {
  const app = Fastify({
    logger: config.nodeEnv !== "test",
    bodyLimit: 64 * 1024,
  });

  await app.register(cookie);
  await app.register(cors, {
    origin: (origin, cb) => {
      if (!origin) return cb(null, true);
      if (config.corsOrigins.includes(origin)) return cb(null, true);
      return cb(new Error("Origin not allowed by CORS"), false);
    },
    credentials: true,
    methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "Idempotency-Key"],
  });

  // Baseline security headers
  app.addHook("onSend", async (_request, reply, payload) => {
    reply.header("X-Content-Type-Options", "nosniff");
    reply.header("X-Frame-Options", "DENY");
    reply.header("Referrer-Policy", "strict-origin-when-cross-origin");
    return payload;
  });

  app.setErrorHandler((err, _request, reply) => {
    if (err instanceof AppError) {
      return reply.status(err.statusCode).send({
        error: {
          code: err.code,
          message: err.message,
          ...(err.details !== undefined ? { details: err.details } : {}),
        },
      });
    }
    const statusCode = (err as { statusCode?: number }).statusCode;
    if (statusCode && statusCode >= 400 && statusCode < 500) {
      const message = err instanceof Error ? err.message : "Bad request.";
      return reply.status(statusCode).send({
        error: { code: "BAD_REQUEST", message },
      });
    }
    app.log.error(err);
    return reply.status(500).send({
      error: { code: "INTERNAL_ERROR", message: "An unexpected server error occurred." },
    });
  });

  const authService = new AuthService(repo, config);
  const categoryService = new CategoryService(repo);
  const sessionService = new SessionService(repo);
  const plannedTaskService = new PlannedTaskService(repo, sessionService);

  const setAuthCookie = (reply: FastifyReply, token: string) => {
    reply.setCookie(config.cookieName, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: config.isProduction,
      path: "/",
      maxAge: config.sessionTtlDays * 86_400,
    });
  };

  const requireAuth = async (request: FastifyRequest) => {
    const authHeader = request.headers.authorization;
    let token: string | undefined;
    if (authHeader && authHeader.toLowerCase().startsWith("bearer ")) {
      token = authHeader.slice(7).trim();
    } else {
      token = request.cookies[config.cookieName];
    }

    if (!token) {
      throw new AppError(401, "UNAUTHORIZED", "Authentication required.");
    }
    const payload = verifyToken(token, config.jwtSecret);
    if (!payload) {
      throw new AppError(401, "UNAUTHORIZED", "Invalid or expired session token.");
    }
    const user = await repo.findUserById(payload.sub);
    if (!user) {
      throw new AppError(401, "UNAUTHORIZED", "Account not found.");
    }
    request.authUserId = user.id;
    request.authUserTimezone = user.timezone;
  };

  // Health & readiness
  app.get("/api/health", async (): Promise<HealthResponseDto> => ({
    status: "ok",
    service: "timelens-api",
    storage: repo.kind,
    timestamp: new Date().toISOString(),
  }));

  // Auth routes
  app.post("/api/auth/register", async (request, reply) => {
    const input = parseOrThrow(RegisterSchema, request.body);
    const result = await authService.register(input);
    await categoryService.ensureDefaultCategories(result.user.id);
    setAuthCookie(reply, result.token);
    return reply.status(201).send(result);
  });

  app.post("/api/auth/login", async (request, reply) => {
    const input = parseOrThrow(LoginSchema, request.body);
    const result = await authService.login(input);
    setAuthCookie(reply, result.token);
    return reply.status(200).send(result);
  });

  app.post("/api/auth/logout", async (_request, reply) => {
    reply.clearCookie(config.cookieName, { path: "/" });
    return reply.status(200).send({ ok: true });
  });

  app.get("/api/auth/me", { preHandler: requireAuth }, async (request) => {
    const user = await authService.getCurrentUser(request.authUserId!);
    return { user };
  });

  app.patch("/api/auth/preferences", { preHandler: requireAuth }, async (request) => {
    const input = parseOrThrow(UpdatePreferencesSchema, request.body);
    const user = await authService.updatePreferences(request.authUserId!, input);
    return { user };
  });

  // Category routes (Phase 2)
  app.get("/api/categories", { preHandler: requireAuth }, async (request) => {
    const categories = await categoryService.listCategories(request.authUserId!);
    return { categories };
  });

  app.post("/api/categories", { preHandler: requireAuth }, async (request, reply) => {
    const input = parseOrThrow(CreateCategorySchema, request.body);
    const category = await categoryService.createCategory(request.authUserId!, input);
    return reply.status(201).send({ category });
  });

  app.patch("/api/categories/:id", { preHandler: requireAuth }, async (request) => {
    const params = request.params as { id: string };
    const categoryId = parseOrThrow(UuidSchema, params.id);
    const input = parseOrThrow(UpdateCategorySchema, request.body);
    const category = await categoryService.updateCategory(request.authUserId!, categoryId, input);
    return { category };
  });

  app.delete("/api/categories/:id", { preHandler: requireAuth }, async (request) => {
    const params = request.params as { id: string };
    const categoryId = parseOrThrow(UuidSchema, params.id);
    const category = await categoryService.archiveCategory(request.authUserId!, categoryId);
    return { category };
  });

  // Planned task routes (Phase 2)
  app.get("/api/plans", { preHandler: requireAuth }, async (request) => {
    const query = parseOrThrow(ListPlannedTasksQuerySchema, request.query ?? {});
    const tasks = await plannedTaskService.listTasks(request.authUserId!, query);
    return { tasks };
  });

  app.post("/api/plans", { preHandler: requireAuth }, async (request, reply) => {
    const input = parseOrThrow(CreatePlannedTaskSchema, request.body);
    const task = await plannedTaskService.createTask(
      request.authUserId!,
      request.authUserTimezone ?? "UTC",
      input
    );
    return reply.status(201).send({ task });
  });

  app.patch("/api/plans/:id", { preHandler: requireAuth }, async (request) => {
    const params = request.params as { id: string };
    const taskId = parseOrThrow(UuidSchema, params.id);
    const input = parseOrThrow(UpdatePlannedTaskSchema, request.body);
    const task = await plannedTaskService.updateTask(request.authUserId!, taskId, input);
    return { task };
  });

  app.delete("/api/plans/:id", { preHandler: requireAuth }, async (request) => {
    const params = request.params as { id: string };
    const taskId = parseOrThrow(UuidSchema, params.id);
    const task = await plannedTaskService.deleteTask(request.authUserId!, taskId);
    return { task };
  });

  app.post("/api/plans/:id/start", { preHandler: requireAuth }, async (request, reply) => {
    const params = request.params as { id: string };
    const taskId = parseOrThrow(UuidSchema, params.id);
    const idempotencyKey = extractIdempotencyKey(request);
    const result = await plannedTaskService.startTask(
      request.authUserId!,
      request.authUserTimezone ?? "UTC",
      taskId,
      idempotencyKey
    );
    return reply.status(201).send(result);
  });

  // Session routes
  app.get("/api/sessions/active", { preHandler: requireAuth }, async (request) => {
    const session = await sessionService.getActiveSession(request.authUserId!);
    return { session };
  });

  app.post("/api/sessions/start", { preHandler: requireAuth }, async (request, reply) => {
    const input = parseOrThrow(StartSessionSchema, request.body ?? {});
    const idempotencyKey = extractIdempotencyKey(request);
    const { session, statusCode } = await sessionService.startSession(
      request.authUserId!,
      request.authUserTimezone ?? "UTC",
      input,
      idempotencyKey
    );
    return reply.status(statusCode).send({ session });
  });

  app.patch("/api/sessions/active", { preHandler: requireAuth }, async (request) => {
    const input = parseOrThrow(UpdateActiveSessionSchema, request.body);
    const session = await sessionService.updateActiveSession(request.authUserId!, input);
    return { session };
  });

  app.post("/api/sessions/:id/stop", { preHandler: requireAuth }, async (request, reply) => {
    const params = request.params as { id: string };
    const sessionId = parseOrThrow(UuidSchema, params.id);
    const input = parseOrThrow(StopSessionSchema, request.body ?? {});
    const idempotencyKey = extractIdempotencyKey(request);
    const { session, statusCode } = await sessionService.stopSession(
      request.authUserId!,
      sessionId,
      input,
      idempotencyKey
    );
    return reply.status(statusCode).send({ session });
  });

  app.get("/api/sessions", { preHandler: requireAuth }, async (request) => {
    const query = parseOrThrow(ListSessionsQuerySchema, request.query ?? {});
    const sessions = await sessionService.listSessions(request.authUserId!, query);
    return { sessions };
  });

  app.patch("/api/sessions/:id", { preHandler: requireAuth }, async (request) => {
    const params = request.params as { id: string };
    const sessionId = parseOrThrow(UuidSchema, params.id);
    const input = parseOrThrow(UpdateSessionSchema, request.body);
    const session = await sessionService.updateSession(request.authUserId!, sessionId, input);
    return { session };
  });

  app.delete("/api/sessions/:id", { preHandler: requireAuth }, async (request) => {
    const params = request.params as { id: string };
    const sessionId = parseOrThrow(UuidSchema, params.id);
    const session = await sessionService.deleteSession(request.authUserId!, sessionId);
    return { session };
  });

  app.addHook("onClose", async () => {
    await repo.close();
  });

  return app;
}
