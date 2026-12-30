# TimeLens — Principal Architecture Review & Design Decisions

> **Verdict:** **APPROVED to start Phase 1** with targeted architectural upgrades baked in from day one. The core strategy (API-first backend + responsive React/TypeScript Web SPA + Capacitor packaging for Android/iOS) is sound, cost-effective, and avoids rewriting the product three times. The recommendations below eliminate the subtle failure modes that usually break time-tracking apps when scaling from Web MVP to multi-device mobile sync.

---

## 1. Decision Summary: Locking Down Ambiguities

The original roadmap lists "X or Y" choices in several layers. Locking these early removes integration friction:

| Layer | Locked Choice | Alternative / When to Switch | Rationale |
| --- | --- | --- | --- |
| **Repo Layout** | **Monorepo (`npm workspaces`)**: `packages/shared`, `apps/api`, `apps/web` | Multi-repo (only if separate org teams own mobile vs API) | Shares Zod schemas, DTO types, and timer math across Web, API, and Capacitor builds — eliminates contract drift. |
| **Web Frontend** | **React 19 + Vite + TypeScript** | Angular (heavier bundle & boilerplate) | Fastest cold start inside Capacitor WebView; best ecosystem for Tailwind, Radix/Shadcn primitives, and Recharts. |
| **Styling & Themes** | **Tailwind CSS + semantic CSS custom properties** (`data-theme="crisp-focus" \| "deep-slate" \| "warm-paper"`) | CSS-in-JS (avoid runtime cost on mobile) | Theme tokens introduced in **Phase 1** instead of retrofitted in Phase 5. Zero runtime overhead. |
| **Backend API** | **Node.js 22 + TypeScript + Fastify** | Spring Boot (if enterprise JVM is a hard requirement) | Shares Zod validation and domain types directly with `packages/shared`. Clean layered structure (`routes → services → repositories`). |
| **Database** | **PostgreSQL** (`pg` + versioned raw SQL migrations) | Supabase/Neon managed Postgres (zero-ops prod) | Relational invariants (partial unique indexes, `timestamptz`, check constraints) guarantee data integrity without heavy ORM magic. |
| **Auth** | **Dual-mode session auth**: `HttpOnly` cookie on Web + `Bearer` token on Capacitor/API | Supabase Auth / OAuth PKCE (recommended when adding Google/Apple Sign-In) | Protects Web against XSS while supporting native mobile storage (Keychain/Keystore) cleanly. |
| **Mobile Bridge** | **Capacitor 6/7** | React Native / Flutter (only if 60fps custom native gestures dominate) | Reuses 95%+ of the Web UI; isolate native features behind a `PlatformBridge` interface. |
| **Email & Cron** | **Resend + External Cron Trigger** (Cloudflare Cron / GitHub Actions / Inngest) | AWS SES at >50k emails/mo | In-process `node-cron` fails silently on sleeping free-tier web containers (Render/Railway). |

---

## 2. Critical Architectural Upgrades (Must-Have Changes)

### 2.1 Server-Authoritative, Monotonic Timer Model
- **Never** persist or increment `elapsed_seconds` via a timer interval.
- Store only `started_at` (UTC `timestamptz`) and `ended_at` (UTC `timestamptz`, nullable when running). Compute elapsed duration from `now - started_at` everywhere (client display uses wall-clock delta so background tab throttling never slows the clock).
- **Single Active Timer Invariant:** Enforce at the database level via a **partial unique index**:
  ```sql
  CREATE UNIQUE INDEX uniq_active_session_per_user
    ON time_sessions (user_id)
    WHERE ended_at IS NULL AND deleted_at IS NULL;
  ```
  This prevents split-brain timers when a user taps "Start" simultaneously on Web and Android.
- **Idle / Abandoned Timer Guardrail (Recommended for Phase 2/3):** Support flagging/auto-prompting timers running longer than e.g. 12–16 hours ("Still working on X? Trim end time?").

### 2.2 Timezone, DST, and Midnight-Spanning Sessions
- Snapshot `timezone` (IANA string, e.g. `America/New_York`) on every session at creation time, and store the user's preferred timezone on `users`.
- When aggregating **Calendar View**, **Daily Totals**, **Streaks**, and **Analytics** (Levels 3–4), **split sessions that cross local midnight** rather than crediting 100% of duration to either start day or end day.
- Use UTC internally everywhere; convert to the user's IANA timezone strictly at the presentation/aggregation boundary.

### 2.3 Offline-Ready & Sync-Safe Data Model (Designed in Phase 1)
Do **not** wait until Level 6 (Android) to retrofit sync fields — adding them on day one costs almost nothing and saves a painful migration later:
- **Client-generated UUID primary keys** (supports offline creation before the server responds).
- **`Idempotency-Key` header** on Start / Stop mutations so double-taps or flaky mobile retries never duplicate sessions.
- **`deleted_at` soft deletes (tombstones)** so offline clients reconcile deletions cleanly.
- **`updated_at` + monotonic `version` integer** for optimistic concurrency and incremental delta sync (`GET /sessions?updatedSince=...`).
- **Source tag** (`web | android | ios | pomodoro | countdown`) for future telemetry and conflict debugging.

### 2.4 Domain Taxonomy Fix: Separate Category from Priority
In the original roadmap, `Professional H/M/L` combines **category** (`Professional`) with **priority** (`H/M/L`). Separate them into orthogonal columns:
- `categories`: `id`, `name`, `kind` (`productive | maintenance | leak`), `color_token`, `is_default`, `sort_order`, `archived_at`.
- `priority`: `high | medium | low | null` on both `planned_tasks` and `time_sessions`.
- **Time-Leak Detection:** Flagging `kind = 'leak'` as a first-class boolean/enum guarantees accurate weekly Time-Leak charts even if a user renames "Distraction" or creates custom leak categories (e.g., "Doomscrolling", "Meetings with no agenda").

### 2.5 Auth & Security Across Web + Capacitor
- **Web:** Use `HttpOnly; SameSite=Lax; Secure` cookies (never store raw JWTs in `localStorage` where XSS can exfiltrate them). Add CSRF protection / `Origin` verification on state-changing requests.
- **Capacitor (Android/iOS):** WebViews run on `capacitor://localhost` / `https://localhost`. Support `Authorization: Bearer <token>` backed by OS Keychain/Keystore (`@capacitor/secure-storage-plugin` or equivalent) rather than plain preferences.
- **App Store Compliance (Mandatory for Level 7):** Apple requires **Sign in with Apple** if any third-party OAuth (e.g. Google) is offered, AND both Apple & Google Play require an **in-app Account Deletion** flow (`DELETE /api/account` purging all user data).
- **Passwords:** Use `scrypt` (Node built-in `crypto.scrypt`, zero native binary issues) or Argon2id. Enforce rate limiting on `/auth/*`.
- **Security Headers & CORS:** Strict CORS allowlist (Web domain + Capacitor origins), CSP, `X-Content-Type-Options`, request body size limits, and Zod validation at every boundary.

### 2.6 Local-First Developer Experience + Production Postgres Parity
- Provide a clean `Repository` interface (`AuthRepository`, `SessionRepository`).
- Ship the production-ready **PostgreSQL SQL migration** (`apps/api/db/migrations/0001_init.sql`) from Phase 1.
- When `DATABASE_URL` is provided, run `PostgresRepository` against Neon/Supabase/local Postgres.
- When `DATABASE_URL` is absent in local dev, fall back automatically to a zero-dependency atomic JSON file store (`apps/api/data/timelens-dev.json`) with a clear warning banner in `/api/health` and server logs — so local development works immediately without Docker, while production always runs strict Postgres constraints.

### 2.7 Focus Timers (Pomodoro / Countdown) Reliability (Level 3)
- Browser tabs heavily throttle `setInterval` when hidden or sleeping. Store `target_end_at` and compute remaining time from `target_end_at - Date.now()`.
- Unlock Web Audio API on the user's Start gesture so completion chimes work reliably across Chrome/Safari/iOS.
- Support tab title live countdown (e.g. `▶ 14:22 — Deep Work | TimeLens`).

### 2.8 Streaks Semantics (Level 3)
Define deterministic streak rules before writing UI:
- A day counts toward a habit streak if `tracked_minutes >= min_daily_threshold` in the user's local timezone.
- Consider an optional **grace day / rest day** rule (1 skip/week or scheduled rest days) so travel/illness doesn't cause users to churn after losing a 40-day streak.

### 2.9 Email Digest & Export Hardening (Level 5)
- Track every digest send in an `email_digest_logs (user_id, period_type, period_key)` table with a `UNIQUE` constraint so retried cron runs never spam users.
- Include `List-Unsubscribe` + `List-Unsubscribe-Post` (RFC 8058) headers to stay out of spam folders.
- Dispatch digests in the user's local timezone window (e.g. Sunday 18:00 local).
- **CSV Injection Guard:** Prefix cell values beginning with `=`, `+`, `-`, `@`, `\t`, or `\r` with a single quote (`'`) before export so spreadsheets never execute user activity names as formulas.
- **PDF Export:** Prefer print-optimized HTML (`@media print`) or client-side generation before adding heavy headless Chromium binaries to a small API container.

### 2.10 Native Mobile Realities for Capacitor (Levels 6–7)
Do not underestimate these native platform boundaries:
- **Android Persistent Notification-Bar Timer (Level 6):** Requires a **custom Android Foreground Service** (Kotlin plugin) — `@capacitor/local-notifications` alone cannot maintain a live ticking lock-screen chronometer or survive Doze mode. Also requires Android 13+ notification permission and Android 14+ foreground service type declaration (`specialUse` or `shortService` justification on Play Store).
- **iOS Live Activities / Dynamic Island (Level 7):** Requires a native Swift **WidgetKit + ActivityKit** extension bundled inside Xcode. Isolate this behind a `TimerSurfaceBridge` interface so the React app calls `bridge.syncActiveTimer(session)` cleanly with no platform branching in UI components.
- **Safe Areas & Hardware Controls:** Apply `viewport-fit=cover` and `env(safe-area-inset-*)` CSS padding from day one on the floating glass timer bar and slide-up modal. Handle Android hardware back button via `@capacitor/app`.
- **Web→Mobile API Origin:** Read `VITE_API_BASE_URL` at build time and avoid hardcoded relative `/api` assumptions in production builds.

### 2.11 Privacy, Observability & Testing
- **Privacy:** Activity names, focus quality, mood/energy tags, and distraction logs are deeply sensitive personal data. Avoid sending activity names to third-party analytics/error trackers (scrub payloads in Sentry).
- **Observability:** Structured JSON logs, request IDs, `/api/health` (liveness) and `/api/ready` (DB check).
- **Testing Strategy:**
  - Unit tests (`Vitest`): timer duration math, midnight-split aggregation (Phase 3/4), CSV sanitizer (Phase 5), Zod schemas.
  - API integration tests: auth lifecycle, single-active-timer invariant, idempotency replay, cross-user access isolation (IDOR checks).
  - E2E tests (Phase 2+): Playwright test for Start → navigate → Stop with blank name → modal capture → Check-in → reload persistence.

---

## 3. Revised Phased Recommendations

| Phase | Additions / Changes from Original Roadmap |
| --- | --- |
| **Phase 1 (Starting Now)** | Monorepo (`shared`, `api`, `web`); Postgres migration SQL + local dev store fallback; dual cookie/Bearer auth; single active timer invariant; idempotency keys; soft delete + sync columns; all **3 themes** wired via CSS tokens upfront; safe-area-aware floating glass bar; slide-up capture modal + 1-tap Focus (1–5) & Energy/Mood check-in. |
| **Phase 2** | Separate `categories` (with `kind: productive \| maintenance \| leak`) from `priority (H/M/L)`; Planning Queue with optimistic UI; abandoned-timer prompt. |
| **Phase 3** | Midnight-split day aggregation utility; wall-clock Pomodoro/Countdown engine; deterministic streak rules + optional rest day; Playwright E2E coverage. |
| **Phase 4** | Pre-aggregated SQL views/queries for Top 10 & Time-Leak trends; index tuning (`user_id, started_at DESC`); Focus-by-Hour heatmap bucketed in user timezone. |
| **Phase 5** | External cron webhook + `email_digest_logs` dedup table; RFC 8058 unsubscribe; CSV formula sanitization; PWA service worker with offline read/queue; full account export & delete. |
| **Phase 6 (Android)** | Capacitor build + custom Kotlin Foreground Service plugin for persistent timer; Keystore token storage; offline mutation outbox queue with exponential backoff; Play Store Data Safety form. |
| **Phase 7 (iOS)** | Capacitor build + Sign in with Apple (if Google OAuth enabled); Keychain token storage; optional WidgetKit/ActivityKit Live Activities plugin; App Store Privacy Nutrition Labels. |

---

## 4. Target Phase 1 Architecture

```text
TimeLens/
├── Plan.md                      # Original product & delivery roadmap
├── PriincipalDesign.md          # Principal Architecture review & decisions
├── package.json                 # npm workspaces root
├── packages/
│   └── shared/                  # Shared TS types, Zod schemas, theme & timer utils
├── apps/
│   ├── api/
│   │   ├── db/migrations/
│   │   │   └── 0001_init.sql    # Production PostgreSQL schema (with all invariants)
│   │   └── src/
│   │       ├── config.ts        # Env validation
│   │       ├── security.ts      # scrypt hashing + signed JWT/HMAC tokens
│   │       ├── repositories/    # Repository interface + Postgres + Dev JSON store
│   │       ├── services/        # Auth & Session business rules
│   │       ├── routes/          # Fastify REST routes (/api/auth, /api/sessions, /api/health)
│   │       └── server.ts        # App factory & entrypoint
│   └── web/
│       └── src/
│           ├── styles/          # Tailwind + semantic theme tokens (3 themes)
│           ├── lib/             # API client (cookie/Bearer, Idempotency-Key), formatting
│           ├── context/         # AuthContext, TimerContext, ThemeContext
│           ├── components/      # GlassTimerBar, CaptureModal, SessionList, AuthView, ThemeSwitcher
│           └── App.tsx          # Responsive SPA shell
```

### Phase 1 API Surface

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Liveness + active storage backend indicator |
| `POST` | `/api/auth/register` | Create user account + issue session cookie & token |
| `POST` | `/api/auth/login` | Authenticate user + issue session cookie & token |
| `POST` | `/api/auth/logout` | Clear session cookie |
| `GET` | `/api/auth/me` | Return authenticated user profile |
| `PATCH` | `/api/auth/preferences` | Update timezone or preferred theme |
| `GET` | `/api/sessions/active` | Return currently running session (or `null`) |
| `POST` | `/api/sessions/start` | Start a session (idempotent; enforces single active timer) |
| `PATCH` | `/api/sessions/active` | Rename / update notes of the running session |
| `POST` | `/api/sessions/:id/stop` | Stop running session with optional name, focus (1–5), energy/mood |
| `DELETE` | `/api/sessions/:id` | Soft-delete a session (tombstone for sync) |
| `GET` | `/api/sessions` | List recent completed sessions (supports `limit`, `updatedSince`) |
| `PATCH` | `/api/sessions/:id` | Edit completed session title, focus quality, energy/mood, or notes |
