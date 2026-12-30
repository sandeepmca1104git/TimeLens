import crypto from "node:crypto";
import path from "node:path";

export interface AppConfig {
  port: number;
  host: string;
  nodeEnv: string;
  isProduction: boolean;
  jwtSecret: string;
  usedGeneratedSecret: boolean;
  sessionTtlDays: number;
  cookieName: string;
  corsOrigins: string[];
  databaseUrl: string | null;
  devStorePath: string;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const nodeEnv = env.NODE_ENV ?? "development";
  const isProduction = nodeEnv === "production";

  let jwtSecret = env.JWT_SECRET?.trim() ?? "";
  let usedGeneratedSecret = false;

  if (!jwtSecret) {
    if (isProduction) {
      throw new Error("JWT_SECRET environment variable is required in production.");
    }
    jwtSecret = crypto.randomBytes(32).toString("hex");
    usedGeneratedSecret = true;
  }

  const rawOrigins =
    env.CORS_ORIGINS ??
    "http://localhost:5173,http://127.0.0.1:5173,capacitor://localhost,https://localhost";
  const corsOrigins = rawOrigins
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);

  const port = Number(env.PORT ?? 4000);
  const sessionTtlDays = Math.max(1, Math.min(90, Number(env.SESSION_TTL_DAYS ?? 30)));
  const databaseUrl = env.DATABASE_URL?.trim() || null;
  const devStorePath = path.resolve(env.DEV_STORE_PATH ?? "./data/timelens-dev.json");

  return {
    port: Number.isFinite(port) ? port : 4000,
    host: env.HOST?.trim() || "127.0.0.1",
    nodeEnv,
    isProduction,
    jwtSecret,
    usedGeneratedSecret,
    sessionTtlDays,
    cookieName: env.COOKIE_NAME?.trim() || "timelens_session",
    corsOrigins,
    databaseUrl,
    devStorePath,
  };
}
