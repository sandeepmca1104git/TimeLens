import { loadConfig } from "./config.js";
import { DevJsonRepository } from "./repositories/devJsonRepository.js";
import { PostgresRepository } from "./repositories/postgresRepository.js";
import { buildServer } from "./server.js";

async function main() {
  const config = loadConfig();

  if (config.usedGeneratedSecret) {
    console.warn(
      "[timelens-api] JWT_SECRET not set — using an ephemeral dev secret (sessions reset on restart)."
    );
  }

  const repo = config.databaseUrl
    ? new PostgresRepository(config.databaseUrl)
    : new DevJsonRepository(config.devStorePath);

  if (repo.kind === "dev-json") {
    console.warn(
      `[timelens-api] DATABASE_URL not set — using local dev store at ${config.devStorePath}`
    );
  }

  await repo.init();
  const app = await buildServer(config, repo);

  const shutdown = async () => {
    await app.close();
    process.exit(0);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);

  await app.listen({ port: config.port, host: config.host });
}

main().catch((err) => {
  console.error("[timelens-api] Failed to start:", err);
  process.exit(1);
});
