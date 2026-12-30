# TimeLens — Developer Guide Phase 2 (`Dev_phase2.md`)

> Technical reference for **Level 2 (Categories, Priorities, Planning & Time-Leaks)**, including exact packages, install commands, step-by-step local run instructions, API & database updates, and a full **Phase 1 → Phase 2 delta comparison**.

- **Roadmap:** [Plan.md](./Plan.md)
- **Principal Architecture Review:** [PriincipalDesign.md](./PriincipalDesign.md)
- **Previous Phase Guide:** [Dev.md](./Dev.md)
- **Current Phase:** **Level 2 — Categories, Priorities, Planning & Time-Leaks**

---

## 1. What Was Added in Phase 2 (Compared to Phase 1)

| Area | Phase 1 (MVP) | Phase 2 (Added / Changed) |
| --- | --- | --- |
| **Domain Taxonomy** | Flat `activityName` + nullable `priority` / `categoryId` columns | **Full separation of Category vs. Priority (`H/M/L`)**; `kind: productive \| maintenance \| leak` enables accurate Time-Leak tracking even after renaming categories |
| **Default Categories** | None seeded | **Auto-seeded idempotently** on user registration & first `GET /api/categories` (covers existing Phase 1 accounts too): `Professional`, `Health`, `Studies`, `Wisdom`, `New Learning`, `Earning`, `Side Hustle`, and `Time-Leak / Distraction` |
| **Category CRUD** | None | Full create, rename, recolor (9 color tokens), change kind (`productive \| maintenance \| leak`), and safe **archive** (preserves historical sessions) |
| **Planning Queue ("Plan Today")** | None | New `planned_tasks` entity with `title`, `categoryId`, `priority (H/M/L)`, `targetMinutes (5–1440)`, `plannedDate (YYYY-MM-DD)`, `status (todo \| in_progress \| done \| skipped)`, and **one-click Start** linking directly to `time_sessions.planned_task_id` |
| **DB Migrations** | Single `0001_init.sql` | Added [0002_phase2_categories_planning.sql](file:///c:/LocalProjects/Other%20Projects/TimeLens/apps/api/db/migrations/0002_phase2_categories_planning.sql); `PostgresRepository.init()` now executes **all `.sql` migrations in sorted order** |
| **API Endpoints** | `/api/health`, `/api/auth/*`, `/api/sessions/*` | Added **9 new endpoints**: `/api/categories` (`GET/POST/PATCH/DELETE`) and `/api/plans` (`GET/POST/PATCH/DELETE` + `POST /api/plans/:id/start`) |
| **Web Navigation & Views** | 2 tabs (`Focus` \| `History`) | 4 tabs (`Focus` \| `Plan` \| `History` \| `Categories`) — floating glass timer bar remains mounted seamlessly across all views |
| **Focus View KPIs** | 3 tiles (`Today`, `Sessions`, `Avg Focus`) | Added **4th KPI tile: `Time-Leak`** (highlights in rose when > 0) + compact **"Up next in today's plan"** preview with 1-click Start |
| **Capture Modal & History** | Name, Focus 1–5, Energy/Mood, Notes | Added optional **Category** picker (Time-Leak highlighted) and **Priority (H/M/L)** picker; History search now also matches category name & priority; rows show colored category pills & priority badges |

---

## 2. Packages & Install Commands

Phase 2 added **`framer-motion`** to `@timelens/web` for physics-based spring transitions (`layoutId` tab/theme indicators, smooth tab reveals, and tactile button feedback), paired with a pure GPU-composited calm-breathing glow CSS system.

### Full Workspace Install (Fresh Clone)

Run from the repo root (`c:\LocalProjects\Other Projects\TimeLens`):

```powershell
npm install
```

### Add `framer-motion` (Already Installed in `@timelens/web`)

```powershell
npm install -w @timelens/web framer-motion
```

### Workspace Package Summary

| Workspace | Dependencies | DevDependencies |
| --- | --- | --- |
| `@timelens/shared` | `zod ^3.24.2` | `typescript ^5.7.3`, `vitest ^3.0.7` |
| `@timelens/api` | `fastify ^5.2.1`, `@fastify/cookie ^11.0.2`, `@fastify/cors ^10.0.2`, `pg ^8.13.3`, `@timelens/shared *` | `tsx ^4.19.2`, `typescript ^5.7.3`, `vitest ^3.0.7`, `@types/node ^22.13.1`, `@types/pg ^8.11.11` |
| `@timelens/web` | `react ^19.0.0`, `react-dom ^19.0.0`, `lucide-react ^0.475.0`, `framer-motion ^12.x`, `@timelens/shared *` | `vite ^6.1.0`, `@vitejs/plugin-react ^4.3.4`, `tailwindcss ^3.4.17`, `postcss ^8.5.1`, `autoprefixer ^10.4.20`, `typescript ^5.7.3`, `@types/react ^19.0.8`, `@types/react-dom ^19.0.3` |

If recreating from scratch:
```powershell
npm install -w @timelens/shared zod
npm install -D -w @timelens/shared typescript vitest

npm install -w @timelens/api fastify @fastify/cookie @fastify/cors pg
npm install -D -w @timelens/api tsx typescript vitest @types/node @types/pg

npm install -w @timelens/web react react-dom lucide-react framer-motion
npm install -D -w @timelens/web vite @vitejs/plugin-react tailwindcss@^3.4.17 postcss autoprefixer typescript @types/react @types/react-dom
```

---

## 3. New & Updated Files in Phase 2

### Shared (`packages/shared`)
- [index.ts](file:///c:/LocalProjects/Other%20Projects/TimeLens/packages/shared/src/index.ts): Added `CATEGORY_KINDS`, `COLOR_TOKENS`, `DEFAULT_CATEGORIES`, `PRIORITY_META`, `TASK_STATUSES`, category & planned task Zod schemas, `CategoryDto`, `PlannedTaskDto`, `plannedTaskId` on `TimeSessionDto`, and `formatTargetMinutes`.
- [index.test.ts](file:///c:/LocalProjects/Other%20Projects/TimeLens/packages/shared/src/index.test.ts): Added tests for default categories, Time-Leak presence, `formatTargetMinutes`, and planned task validation.

### API (`apps/api`)
- [0002_phase2_categories_planning.sql](file:///c:/LocalProjects/Other%20Projects/TimeLens/apps/api/db/migrations/0002_phase2_categories_planning.sql): Adds `planned_tasks` table and `time_sessions.planned_task_id` FK column.
- [types.ts](file:///c:/LocalProjects/Other%20Projects/TimeLens/apps/api/src/repositories/types.ts): Extended repository contract with Category & Planned Task methods.
- [devJsonRepository.ts](file:///c:/LocalProjects/Other%20Projects/TimeLens/apps/api/src/repositories/devJsonRepository.ts): Persists `categories` and `plannedTasks` (backward-compatible with existing Phase 1 JSON store files).
- [postgresRepository.ts](file:///c:/LocalProjects/Other%20Projects/TimeLens/apps/api/src/repositories/postgresRepository.ts): Runs sorted migrations (`0001_init.sql`, `0002_phase2_categories_planning.sql`) + SQL CRUD for categories and planned tasks.
- [categoryService.ts](file:///c:/LocalProjects/Other%20Projects/TimeLens/apps/api/src/services/categoryService.ts): Idempotent default category seeding + CRUD + archive.
- [plannedTaskService.ts](file:///c:/LocalProjects/Other%20Projects/TimeLens/apps/api/src/services/plannedTaskService.ts): Planning queue CRUD + `startTask` (launches linked active timer & marks task `in_progress`).
- [server.ts](file:///c:/LocalProjects/Other%20Projects/TimeLens/apps/api/src/server.ts): Wires `/api/categories` and `/api/plans` routes + auto-seeds defaults on register.
- [api.test.ts](file:///c:/LocalProjects/Other%20Projects/TimeLens/apps/api/src/api.test.ts): Added end-to-end Phase 2 integration test (seeding, duplicate `409`, rename/archive, plan creation, 1-click start, mark done, soft delete).

### Web (`apps/web`)
- [api.ts](file:///c:/LocalProjects/Other%20Projects/TimeLens/apps/web/src/lib/api.ts): Added client methods for categories & planned tasks.
- [TimerContext.tsx](file:///c:/LocalProjects/Other%20Projects/TimeLens/apps/web/src/context/TimerContext.tsx): Manages categories, today's planned tasks, `startFromPlannedTask`, and category/priority metadata on timers.
- [CategoryControls.tsx](file:///c:/LocalProjects/Other%20Projects/TimeLens/apps/web/src/components/CategoryControls.tsx): Reusable `CategoryBadge`, `PriorityBadge`, `CategoryPicker`, `PriorityPicker`.
- [PlanView.tsx](file:///c:/LocalProjects/Other%20Projects/TimeLens/apps/web/src/components/PlanView.tsx): "Plan Today" view with quick task composer, priority filters, Planned vs. Tracked progress bar, 1-click Start, completion toggle, and delete.
- [CategoriesView.tsx](file:///c:/LocalProjects/Other%20Projects/TimeLens/apps/web/src/components/CategoriesView.tsx): Grouped view (`Productive`, `Maintenance`, `Time-Leak`) with custom category create, inline edit, color picker, and archive.
- [CaptureModal.tsx](file:///c:/LocalProjects/Other%20Projects/TimeLens/apps/web/src/components/CaptureModal.tsx), [SessionList.tsx](file:///c:/LocalProjects/Other%20Projects/TimeLens/apps/web/src/components/SessionList.tsx), and [App.tsx](file:///c:/LocalProjects/Other%20Projects/TimeLens/apps/web/src/App.tsx): Updated with category/priority pickers, badges, 4-tab navigation, Time-Leak KPI card, and Plan preview.
- [GlassTimerBar.tsx](file:///c:/LocalProjects/Other%20Projects/TimeLens/apps/web/src/components/GlassTimerBar.tsx): Added a minimalist hairline metadata strip right under the timer row with optional **Category** selector (colored dot / Time-Leak icon) and optional **Priority (`High` · `Medium` · `Low`)** pills — editable before Start or live while running across all 3 themes.

---

## 4. Phase 2 API Endpoints

All Phase 2 routes require authentication (either `HttpOnly` cookie or `Authorization: Bearer <token>`):

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/categories` | List active categories (idempotently seeds defaults for existing Phase 1 users) |
| `POST` | `/api/categories` | Create custom category (`name`, `kind`, `colorToken`) — `409` on duplicate name |
| `PATCH` | `/api/categories/:id` | Update category name, kind, color, or sort order |
| `DELETE` | `/api/categories/:id` | Archive category (preserves historical session references) |
| `GET` | `/api/plans?date=YYYY-MM-DD` | List planned tasks (filter by local date) |
| `POST` | `/api/plans` | Create planned task (`title`, `priority`, `targetMinutes`, `categoryId`, `plannedDate`) |
| `PATCH` | `/api/plans/:id` | Edit task details or toggle `status` (`todo`, `in_progress`, `done`, `skipped`) |
| `DELETE` | `/api/plans/:id` | Soft-delete planned task |
| `POST` | `/api/plans/:id/start` | **One-click Start** — launches active timer linked via `plannedTaskId` and sets task to `in_progress` |

---

## 5. Step-by-Step: Run Phase 2 Locally

### Option A — Quick Start (JSON Dev Store, Zero External Services)

1. **Install dependencies** (only needed on fresh clone):
   ```powershell
   npm install
   ```
2. **Build all workspaces** (required so `@timelens/shared` emits updated Phase 2 types):
   ```powershell
   npm run build
   ```
3. **Run tests** (optional verification):
   ```powershell
   npm test
   ```
4. **Terminal 1 — Start the API** (`http://127.0.0.1:4000`):
   ```powershell
   npm run dev:api
   ```
5. **Terminal 2 — Start the Web app** (`http://localhost:5173`):
   ```powershell
   npm run dev:web
   ```
6. **Open `http://localhost:5173`:**
   - Existing Phase 1 accounts automatically receive the 8 default categories on first load.
   - Open **Plan** to add tasks with `High/Medium/Low` priority, category, and target minutes; click **Start** on any task to launch the timer immediately.
   - Open **Categories** to create custom categories or flag distraction buckets as **Time-Leak**.
   - Return to **Focus** to see your **Time-Leak** KPI tile and **Up next in today's plan** preview.

### Option B — Local PostgreSQL Mode

1. Ensure PostgreSQL 14+ is running.
2. Configure `DATABASE_URL` and `JWT_SECRET` in `apps/api/.env` (see [apps/api/.env.example](file:///c:/LocalProjects/Other%20Projects/TimeLens/apps/api/.env.example)).
3. Start the API (`npm run dev:api`) — both `0001_init.sql` and `0002_phase2_categories_planning.sql` apply automatically in order.

---

## 6. Verification Checklist

- `npm run build`: compiles `@timelens/shared`, `@timelens/api`, and `@timelens/web` (Vite production bundle).
- `npm test`: runs shared unit tests (7 tests) + API Phase 1 & Phase 2 integration tests (2 full lifecycle suites).
- `GET http://127.0.0.1:4000/api/health`: confirms active storage backend (`dev-json` or `postgres`).

---

## 7. Next Up (Phase 3)

- **Level 3 — Calendar View, Focus Timers & Streaks:**
  - Midnight-split day aggregation utility in `@timelens/shared`
  - Monthly/weekly Calendar grid with day-wise tracked time & click-to-inspect drawer
  - Wall-clock Pomodoro timer (animated SVG progress ring + Web Audio chime) & Activity countdown timer auto-logging to history
  - Deterministic daily consistency streak counters with milestone animations
