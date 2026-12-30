import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { loadConfig } from "./config.js";
import { DevJsonRepository } from "./repositories/devJsonRepository.js";
import { buildServer } from "./server.js";

async function createTestApp() {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "timelens-api-test-"));
  const storePath = path.join(dir, "store.json");
  const config = loadConfig({
    NODE_ENV: "test",
    JWT_SECRET: "test-secret-key-with-plenty-of-length-12345",
    DEV_STORE_PATH: storePath,
  });
  const repo = new DevJsonRepository(storePath);
  await repo.init();
  const app = await buildServer(config, repo);
  return { app, dir };
}

const cleanupDirs: string[] = [];

afterEach(async () => {
  while (cleanupDirs.length > 0) {
    const dir = cleanupDirs.pop()!;
    await fs.rm(dir, { recursive: true, force: true });
  }
});

describe("TimeLens API Phase 1", () => {
  it("supports register, login, preferences, and single-active-timer lifecycle", async () => {
    const { app, dir } = await createTestApp();
    cleanupDirs.push(dir);

    const healthRes = await app.inject({ method: "GET", url: "/api/health" });
    expect(healthRes.statusCode).toBe(200);
    expect(healthRes.json().storage).toBe("dev-json");

    // Register User A
    const regA = await app.inject({
      method: "POST",
      url: "/api/auth/register",
      payload: {
        email: "alice@example.com",
        password: "StrongPassword123",
        displayName: "Alice",
        timezone: "America/New_York",
        theme: "deep-slate",
      },
    });
    expect(regA.statusCode).toBe(201);
    const tokenA = regA.json().token as string;
    const authHeaderA = { authorization: `Bearer ${tokenA}` };

    // Verify /me works with Bearer token
    const meRes = await app.inject({ method: "GET", url: "/api/auth/me", headers: authHeaderA });
    expect(meRes.statusCode).toBe(200);
    expect(meRes.json().user.theme).toBe("deep-slate");

    // Start session with Idempotency-Key
    const start1 = await app.inject({
      method: "POST",
      url: "/api/sessions/start",
      headers: { ...authHeaderA, "idempotency-key": "start-key-1" },
      payload: { activityName: "" },
    });
    expect(start1.statusCode).toBe(201);
    const sessionId = start1.json().session.id as string;

    // Replay with same Idempotency-Key returns same session (no 409)
    const startReplay = await app.inject({
      method: "POST",
      url: "/api/sessions/start",
      headers: { ...authHeaderA, "idempotency-key": "start-key-1" },
      payload: { activityName: "" },
    });
    expect(startReplay.statusCode).toBe(201);
    expect(startReplay.json().session.id).toBe(sessionId);

    // Starting a second distinct session enforces single-active-timer invariant (409)
    const conflictStart = await app.inject({
      method: "POST",
      url: "/api/sessions/start",
      headers: authHeaderA,
      payload: { activityName: "Competing timer" },
    });
    expect(conflictStart.statusCode).toBe(409);
    expect(conflictStart.json().error.code).toBe("ACTIVE_SESSION_EXISTS");

    // Register User B and ensure cross-user isolation
    const regB = await app.inject({
      method: "POST",
      url: "/api/auth/register",
      payload: {
        email: "bob@example.com",
        password: "StrongPassword123",
        displayName: "Bob",
        timezone: "UTC",
      },
    });
    const authHeaderB = { authorization: `Bearer ${regB.json().token as string}` };

    const crossStop = await app.inject({
      method: "POST",
      url: `/api/sessions/${sessionId}/stop`,
      headers: authHeaderB,
      payload: { activityName: "Hijacked" },
    });
    expect(crossStop.statusCode).toBe(404);

    // Stop Alice's session with Focus Quality and Energy/Mood check-in
    const stopRes = await app.inject({
      method: "POST",
      url: `/api/sessions/${sessionId}/stop`,
      headers: authHeaderA,
      payload: {
        activityName: "Architecture design review",
        focusQuality: 5,
        energyMood: "energized",
        notes: "Locked monorepo structure",
      },
    });
    expect(stopRes.statusCode).toBe(200);
    expect(stopRes.json().session.activityName).toBe("Architecture design review");
    expect(stopRes.json().session.focusQuality).toBe(5);
    expect(stopRes.json().session.energyMood).toBe("energized");

    // Active session should now be null
    const activeAfter = await app.inject({
      method: "GET",
      url: "/api/sessions/active",
      headers: authHeaderA,
    });
    expect(activeAfter.json().session).toBeNull();

    // Completed session appears in history
    const listRes = await app.inject({
      method: "GET",
      url: "/api/sessions",
      headers: authHeaderA,
    });
    expect(listRes.statusCode).toBe(200);
    expect(listRes.json().sessions).toHaveLength(1);

    // Soft-delete hides it from default listing but keeps tombstone for delta sync
    const delRes = await app.inject({
      method: "DELETE",
      url: `/api/sessions/${sessionId}`,
      headers: authHeaderA,
    });
    expect(delRes.statusCode).toBe(200);
    expect(delRes.json().session.deletedAt).not.toBeNull();

    const listAfterDel = await app.inject({
      method: "GET",
      url: "/api/sessions",
      headers: authHeaderA,
    });
    expect(listAfterDel.json().sessions).toHaveLength(0);

    const listTombstones = await app.inject({
      method: "GET",
      url: "/api/sessions?includeDeleted=true&updatedSince=2020-01-01T00:00:00.000Z",
      headers: authHeaderA,
    });
    expect(listTombstones.json().sessions).toHaveLength(1);

    await app.close();
  });

  it("supports Phase 2 default categories, custom CRUD, Time-Leak, and planning queue one-click start", async () => {
    const { app, dir } = await createTestApp();
    cleanupDirs.push(dir);

    const reg = await app.inject({
      method: "POST",
      url: "/api/auth/register",
      payload: {
        email: "planner@example.com",
        password: "StrongPassword123",
        displayName: "Planner",
        timezone: "America/New_York",
      },
    });
    expect(reg.statusCode).toBe(201);
    const headers = { authorization: `Bearer ${reg.json().token as string}` };

    // Default categories auto-seeded on register
    const catList = await app.inject({ method: "GET", url: "/api/categories", headers });
    expect(catList.statusCode).toBe(200);
    const cats = catList.json().categories as Array<{ id: string; name: string; kind: string }>;
    expect(cats.length).toBeGreaterThanOrEqual(8);
    expect(cats.some((c) => c.kind === "leak")).toBe(true);
    const proCat = cats.find((c) => c.name === "Professional")!;

    // Create custom category
    const createCat = await app.inject({
      method: "POST",
      url: "/api/categories",
      headers,
      payload: { name: "Deep Writing", kind: "productive", colorToken: "violet" },
    });
    expect(createCat.statusCode).toBe(201);
    const customCatId = createCat.json().category.id as string;

    // Duplicate category name returns 409
    const dupCat = await app.inject({
      method: "POST",
      url: "/api/categories",
      headers,
      payload: { name: "deep writing", kind: "productive", colorToken: "violet" },
    });
    expect(dupCat.statusCode).toBe(409);

    // Update and archive custom category
    const updCat = await app.inject({
      method: "PATCH",
      url: `/api/categories/${customCatId}`,
      headers,
      payload: { name: "Writing & Essays", colorToken: "amber" },
    });
    expect(updCat.statusCode).toBe(200);
    expect(updCat.json().category.name).toBe("Writing & Essays");

    const archCat = await app.inject({
      method: "DELETE",
      url: `/api/categories/${customCatId}`,
      headers,
    });
    expect(archCat.statusCode).toBe(200);
    expect(archCat.json().category.archivedAt).not.toBeNull();

    // Create planned task with priority & target duration
    const createPlan = await app.inject({
      method: "POST",
      url: "/api/plans",
      headers,
      payload: {
        title: "Finalize Phase 2 API",
        priority: "high",
        targetMinutes: 60,
        categoryId: proCat.id,
        plannedDate: "2026-12-29",
      },
    });
    expect(createPlan.statusCode).toBe(201);
    const taskId = createPlan.json().task.id as string;

    // List plans for that date
    const listPlans = await app.inject({
      method: "GET",
      url: "/api/plans?date=2026-12-29",
      headers,
    });
    expect(listPlans.statusCode).toBe(200);
    expect(listPlans.json().tasks).toHaveLength(1);

    // One-click Start from planned task
    const startPlan = await app.inject({
      method: "POST",
      url: `/api/plans/${taskId}/start`,
      headers,
    });
    expect(startPlan.statusCode).toBe(201);
    expect(startPlan.json().task.status).toBe("in_progress");
    expect(startPlan.json().session.plannedTaskId).toBe(taskId);
    expect(startPlan.json().session.categoryId).toBe(proCat.id);
    expect(startPlan.json().session.priority).toBe("high");

    // Mark task done
    const donePlan = await app.inject({
      method: "PATCH",
      url: `/api/plans/${taskId}`,
      headers,
      payload: { status: "done" },
    });
    expect(donePlan.statusCode).toBe(200);
    expect(donePlan.json().task.status).toBe("done");

    // Soft delete planned task
    const delPlan = await app.inject({ method: "DELETE", url: `/api/plans/${taskId}`, headers });
    expect(delPlan.statusCode).toBe(200);

    const listPlansAfter = await app.inject({
      method: "GET",
      url: "/api/plans?date=2026-12-29",
      headers,
    });
    expect(listPlansAfter.json().tasks).toHaveLength(0);

    await app.close();
  });
});
