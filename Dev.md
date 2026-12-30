# TimeLens — Developer Guide (`Dev.md`)

> Living technical reference updated at the end of every phase. Covers architecture layout, installed packages, install commands, environment variables, database setup, API reference, and step-by-step instructions to run TimeLens locally.

- **Roadmap:** [Plan.md](./Plan.md)
- **Principal Architecture Review:** [PriincipalDesign.md](./PriincipalDesign.md)
- **Current Phase:** **Level 1 (Core Frictionless Timer & Smart Capture) — Complete**

---

## 1. Prerequisites

| Tool | Required Version | Notes |
| --- | --- | --- |
| **Node.js** | `>= 20.0.0` (verified on `v22.20.0`) | Used for all workspaces (`shared`, `api`, `web`) |
| **npm** | `>= 10.x` (verified on `10.9.3`) | Manages `npm workspaces` |
| **Git** | Any recent version (verified on `2.45.1`) | Source control |
| **PostgreSQL** | `14+` *(optional for local dev)* | Not required locally — API falls back to a JSON dev store when `DATABASE_URL` is unset |

---

## 2. Monorepo Structure

```text
TimeLens/
├── Plan.md                         # Product & 7-level delivery roadmap
├── PriincipalDesign.md             # Principal Architecture review & decisions
├── Dev.md                          # This file — living developer guide
├── README.md                       # Quick-start summary
├── package.json                    # npm workspaces root scripts
├── packages/
│   └── shared/                     # @timelens/shared — Zod schemas, DTOs, theme & timer helpers
│       ├── package.json
│       ├── tsconfig.json
│       └── src/
│           ├── index.ts
│           └── index.test.ts
├── apps/
│   ├── api/                        # @timelens/api — Fastify REST API + PostgreSQL / Dev JSON store
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   ├── .env.example
│   │   ├── db/migrations/
│   │   │   └── 0001_init.sql       # Production PostgreSQL schema
│   │   └── src/
│   │       ├── config.ts
│   │       ├── errors.ts
│   │       ├── security.ts         # scrypt password hashing + HS256 JWT (node:crypto)
│   │       ├── repositories/       # Interface + DevJsonRepository + PostgresRepository
│   │       ├── services/           # AuthService, SessionService
│   │       ├── server.ts           # Fastify app factory & routes
│   │       ├── index.ts            # Server entrypoint
│   │       └── api.test.ts         # Integration tests (Fastify inject)
│   └── web/                        # @timelens/web — React 19 + Vite + Tailwind CSS SPA
│       ├── package.json
│       ├── tsconfig.json
│       ├── vite.config.ts          # Dev proxy (/api -> http://127.0.0.1:4000)
│       ├── tailwind.config.js
│       ├── postcss.config.js
│       ├── index.html              # viewport-fit=cover (Capacitor safe-area ready)
│       └── src/
│           ├── main.tsx
│           ├── App.tsx
│           ├── vite-env.d.ts
│           ├── styles/index.css    # 3 theme token sets (Crisp Focus, Deep Slate, Warm Paper)
│           ├── lib/api.ts          # Fetch client (credentials + Idempotency-Key)
│           ├── context/            # ThemeContext, AuthContext, TimerContext
│           └── components/         # Logo, ThemeSwitcher, CheckInControls, GlassTimerBar,
│                                   # CaptureModal, QuickCheckInToast, SessionList, AuthView
```

---

## 3. Packages & Install Commands

### 3.1 Install All Existing Dependencies (Fresh Clone)

Run from the repository root (`c:\LocalProjects\Other Projects\TimeLens`):

```powershell
npm install
```

### 3.2 Package Inventory by Workspace

#### `@timelens/shared` (`packages/shared/package.json`)

| Type | Package | Version | Purpose |
| --- | --- | --- | --- |
| dependency | `zod` | `^3.24.2` | Shared request/response validation schemas |
| devDependency | `typescript` | `^5.7.3` | Type checking and `.d.ts` build |
| devDependency | `vitest` | `^3.0.7` | Unit tests for timer & timezone helpers |

Re-install command (if adding fresh):
```powershell
npm install -w @timelens/shared zod
npm install -D -w @timelens/shared typescript vitest
```

#### `@timelens/api` (`apps/api/package.json`)

| Type | Package | Version | Purpose |
| --- | --- | --- | --- |
| dependency | `fastify` | `^5.2.1` | High-performance REST HTTP server |
| dependency | `@fastify/cookie` | `^11.0.2` | `HttpOnly` session cookies for Web auth |
| dependency | `@fastify/cors` | `^10.0.2` | CORS allowlist (Web + Capacitor origins) |
| dependency | `pg` | `^8.13.3` | PostgreSQL connection pool & queries |
| dependency | `@timelens/shared` | `*` | Shared workspace schemas & DTO types |
| devDependency | `tsx` | `^4.19.2` | Watch-mode TypeScript runner (`npm run dev:api`) |
| devDependency | `typescript` | `^5.7.3` | Type checking and build |
| devDependency | `vitest` | `^3.0.7` | Fastify integration tests |
| devDependency | `@types/node` | `^22.13.1` | Node.js type definitions |
| devDependency | `@types/pg` | `^8.11.11` | PostgreSQL client type definitions |

> **Zero-bloat security note:** Password hashing (`crypto.scrypt`) and HS256 JWT signing/verification (`crypto.createHmac` + `crypto.timingSafeEqual`) use Node.js built-in `node:crypto` — no native C++ addons or extra JWT dependencies required.

Re-install command (if adding fresh):
```powershell
npm install -w @timelens/api fastify @fastify/cookie @fastify/cors pg
npm install -D -w @timelens/api tsx typescript vitest @types/node @types/pg
```

#### `@timelens/web` (`apps/web/package.json`)

| Type | Package | Version | Purpose |
| --- | --- | --- | --- |
| dependency | `react` | `^19.0.0` | UI library |
| dependency | `react-dom` | `^19.0.0` | DOM renderer |
| dependency | `lucide-react` | `^0.475.0` | Crisp SVG icon set |
| dependency | `@timelens/shared` | `*` | Shared workspace schemas, types & formatters |
| devDependency | `vite` | `^6.1.0` | Dev server & production bundler |
| devDependency | `@vitejs/plugin-react` | `^4.3.4` | React Fast Refresh + JSX transform |
| devDependency | `tailwindcss` | `^3.4.17` | Utility-first CSS (v3 for Capacitor WebView stability) |
| devDependency | `postcss` | `^8.5.1` | CSS pipeline for Tailwind |
| devDependency | `autoprefixer` | `^10.4.20` | Vendor prefixes |
| devDependency | `typescript` | `^5.7.3` | Strict type checking |
| devDependency | `@types/react` | `^19.0.8` | React type definitions |
| devDependency | `@types/react-dom` | `^19.0.3` | React DOM type definitions |

Re-install command (if adding fresh):
```powershell
npm install -w @timelens/web react react-dom lucide-react
npm install -D -w @timelens/web vite @vitejs/plugin-react tailwindcss@^3.4.17 postcss autoprefixer typescript @types/react @types/react-dom
```

---

## 4. Environment Variables

### 4.1 API (`apps/api/.env`)

Template file: [apps/api/.env.example](file:///c:/LocalProjects/Other%20Projects/TimeLens/apps/api/.env.example)

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `4000` | HTTP port for the Fastify API |
| `HOST` | `127.0.0.1` | Bind host (`0.0.0.0` in Docker/cloud hosting) |
| `NODE_ENV` | `development` | `development`, `test`, or `production` |
| `JWT_SECRET` | *(ephemeral in dev)* | **Required in production.** Strong random 32+ byte secret |
| `SESSION_TTL_DAYS` | `30` | Token/cookie lifetime (1–90 days) |
| `COOKIE_NAME` | `timelens_session` | Name of the `HttpOnly` auth cookie |
| `CORS_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173,capacitor://localhost,https://localhost` | Comma-separated allowed origins |
| `DATABASE_URL` | *(empty)* | Leave empty for local JSON dev store; set to Postgres URL for production |
| `DEV_STORE_PATH` | `./data/timelens-dev.json` | Location of the local JSON store when `DATABASE_URL` is unset |

### 4.2 Web (`apps/web/.env`)

| Variable | Default | Description |
| --- | --- | --- |
| `VITE_API_BASE_URL` | `""` (empty) | Leave empty in local dev so Vite proxies `/api` → `http://127.0.0.1:4000`. Set to full API URL for production Web and Capacitor Android/iOS builds. |

---

## 5. Step-by-Step: Run Locally

### Option A — Quick Start (Zero External Dependencies, JSON Dev Store)

1. **Install dependencies** (from repo root):
   ```powershell
   npm install
   ```

2. **Build all workspaces** (compiles `@timelens/shared` so `api` and `web` can import its `dist/` types):
   ```powershell
   npm run build
   ```

3. **Terminal 1 — Start the API server** (`http://127.0.0.1:4000`):
   ```powershell
   npm run dev:api
   ```
   You should see:
   - Warning that `JWT_SECRET` is ephemeral (expected in local dev)
   - Warning that `DATABASE_URL` is unset (using `apps/api/data/timelens-dev.json`)
   - `Server listening at http://127.0.0.1:4000`

4. **Terminal 2 — Start the Web frontend** (`http://localhost:5173`):
   ```powershell
   npm run dev:web
   ```

5. **Open the app:**
   Navigate to `http://localhost:5173` in your browser.
   - Create a local account (auto-detects your browser timezone).
   - Switch themes anytime (**Crisp Focus**, **Deep Slate**, **Warm Paper**).
   - Tap **Start** in the bottom floating glass timer bar; try stopping both **with a name** (immediate save + non-blocking 1-tap check-in toast) and **with a blank name** (slide-up Smart Capture modal).

6. **Verify API health:**
   ```powershell
   Invoke-RestMethod http://127.0.0.1:4000/api/health
   ```
   Expected: `status: "ok"`, `storage: "dev-json"`.

### Option B — Local PostgreSQL Mode

1. Ensure PostgreSQL 14+ is running and create a database (e.g. `timelens`).
2. Copy `apps/api/.env.example` to `apps/api/.env` and set:
   ```env
   DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@localhost:5432/timelens
   JWT_SECRET=a-long-random-string-at-least-32-characters
   ```
3. Run `npm run dev:api` — migration [0001_init.sql](file:///c:/LocalProjects/Other%20Projects/TimeLens/apps/api/db/migrations/0001_init.sql) runs automatically on startup.
4. `GET http://127.0.0.1:4000/api/health` should now report `storage: "postgres"`.

> **Note:** `apps/api/src/index.ts` reads `process.env`. In Node.js 22, pass your env file with `node --env-file=apps/api/.env` when running compiled `dist/index.js`, or export variables in PowerShell (`$env:DATABASE_URL="..."`).

---

## 6. Root Scripts & Verification Commands

| Command | Description |
| --- | --- |
| `npm run build` | Builds `@timelens/shared` → `@timelens/api` → `@timelens/web` |
| `npm run typecheck` | Runs `tsc --noEmit` across all three workspaces |
| `npm test` | Runs Vitest unit tests (`shared`) and integration tests (`api`) |
| `npm run dev:api` | Starts Fastify API with hot reload (`tsx watch`) |
| `npm run dev:web` | Starts Vite dev server on `http://localhost:5173` |
| `node apps/api/dist/index.js` | Runs compiled production API |
| `npm run preview -w @timelens/web` | Previews compiled production Web bundle locally |

---

## 7. Phase 1 API Surface

| Method | Endpoint | Auth | Notes |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Returns `{ status, service, storage, timestamp }` |
| `POST` | `/api/auth/register` | Public | Creates account; sets `HttpOnly` cookie + returns Bearer `token` |
| `POST` | `/api/auth/login` | Public | Authenticates user; sets cookie + returns `token` |
| `POST` | `/api/auth/logout` | Public | Clears auth cookie |
| `GET` | `/api/auth/me` | Required | Returns authenticated user profile |
| `PATCH` | `/api/auth/preferences` | Required | Updates `displayName`, `timezone`, or `theme` |
| `GET` | `/api/sessions/active` | Required | Returns currently running session or `null` |
| `POST` | `/api/sessions/start` | Required | Supports `Idempotency-Key`. Returns `409 ACTIVE_SESSION_EXISTS` if one is already running |
| `PATCH` | `/api/sessions/active` | Required | Updates name/notes/priority/category of the active session |
| `POST` | `/api/sessions/:id/stop` | Required | Supports `Idempotency-Key`. Stops timer & saves optional `focusQuality` (1–5), `energyMood`, `notes` |
| `GET` | `/api/sessions` | Required | Lists completed sessions (`limit`, `updatedSince`, `includeDeleted`) |
| `PATCH` | `/api/sessions/:id` | Required | Edits a completed session |
| `DELETE` | `/api/sessions/:id` | Required | Soft-deletes session (`deletedAt` tombstone for sync) |

---

## 8. Database Schema Summary (Phase 1)

Source: [apps/api/db/migrations/0001_init.sql](file:///c:/LocalProjects/Other%20Projects/TimeLens/apps/api/db/migrations/0001_init.sql)

- `users`: UUID PK, case-insensitive unique active `email`, `scrypt` `password_hash`, `display_name`, IANA `timezone`, `theme` check constraint, `deleted_at`.
- `categories`: Forward-compatible anchor for Level 2 (`kind IN ('productive', 'maintenance', 'leak')`, `color_token`, `is_default`, `sort_order`, `archived_at`).
- `time_sessions`: Client UUID PK, `user_id`, `activity_name`, `notes`, `category_id`, `priority`, UTC `started_at` / `ended_at` (`ended_at >= started_at`), `timezone`, `focus_quality` (1–5), `energy_mood`, `source`, `version`, `updated_at`, `deleted_at`.
  - Partial unique index `uniq_active_session_per_user`: guarantees max 1 active timer per user.
- `idempotency_keys`: Composite PK `(user_id, key)` storing cached response for safe mobile retries.

---

## 9. Troubleshooting

| Issue | Fix |
| --- | --- |
| `Cannot find module '@timelens/shared'` | Run `npm run build -w @timelens/shared` from the root (or full `npm run build`). |
| Reset local dev data | Stop the API and delete `apps/api/data/timelens-dev.json` (git-ignored). It recreates automatically on next start. |
| Port `4000` or `5173` already in use | Override API with `$env:PORT=4001; npm run dev:api` and update proxy target in `apps/web/vite.config.ts`. |
| CORS error from mobile/other origin | Add the origin to `CORS_ORIGINS` (comma-separated). |
| `JWT_SECRET environment variable is required` | Only enforced when `NODE_ENV=production`. Set a 32+ char secret in env. |
| Auth resets after API restart in dev | Normal when `JWT_SECRET` is unset (ephemeral secret). Set a fixed `JWT_SECRET` for persistent dev sessions. |

---

## 10. Phase Progress & Update Log

Update this section (plus Sections 3, 7, and 8) at the end of every phase:

- [x] **Level 1 — Core Frictionless Timer & Smart Capture (Web MVP)**
  - Monorepo (`@timelens/shared`, `@timelens/api`, `@timelens/web`)
  - Dual cookie/Bearer auth (`scrypt` + HS256 JWT)
  - Floating glass timer bar, 3 CSS-token themes, slide-up capture modal, 1-tap Focus (1–5) & Energy/Mood check-in
  - PostgreSQL migration `0001_init.sql` + local JSON dev store fallback
  - Verified: `npm run build` and `npm test` passing (5/5 shared unit tests + API lifecycle integration test)
- [x] **Level 2 — Categories, Priorities, Planning & Time-Leaks** *(see [Dev_phase2.md](./Dev_phase2.md))*
  - Custom category CRUD (default set + `leak` kind separated from `priority`)
  - "Plan Today" priority queue with target duration & 1-click Start
- [x] **Level 3 — Calendar View, Focus Timers & Streaks** *(see [Dev_phase3.md](./Dev_phase3.md))*
  - Midnight-split day aggregation, Pomodoro & Countdown timers, streak counters
- [ ] **Level 4 — Analytics & Self-Improvement Insights**
  - Recharts integration (`recharts`), Top 10 reports, Planned vs. Actual, Focus-by-Hour, Time-Leak trends
- [ ] **Level 5 — Email Reports, Reflection & Polish (Web v1.0)**
  - Resend + external cron webhook, weekly 1-line reflection, CSV/PDF export, PWA manifest
- [ ] **Level 6 — Android App Rollout (Capacitor)**
  - Capacitor packages, Android Foreground Service plugin, Keystore auth, Play Store build
- [ ] **Level 7 — iOS App Rollout (Capacitor)**
  - Xcode build, Keychain auth, Sign in with Apple, optional Live Activities / Dynamic Island
