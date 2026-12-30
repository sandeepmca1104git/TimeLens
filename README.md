# TimeLens

Frictionless time capture, focus quality check-ins, and self-improvement insights — built API-first for **Web → Android → iOS**.

- **Roadmap:** [Plan.md](./Plan.md)
- **Principal Architecture Review:** [PriincipalDesign.md](./PriincipalDesign.md)

## Structure

- `packages/shared` — Shared TypeScript DTOs, Zod validation schemas, themes, and wall-clock timer helpers.
- `apps/api` — Fastify REST API with dual cookie/Bearer auth, single-active-timer invariant, idempotency keys, soft deletes, and production PostgreSQL migration (`apps/api/db/migrations/0001_init.sql`).
- `apps/web` — React 19 + Vite + Tailwind SPA with 3 semantic themes (**Crisp Focus**, **Deep Slate**, **Warm Paper**), floating glass timer bar, slide-up capture modal, and optional 1-tap Focus (1–5) & Energy/Mood check-in.

## Run Locally (Phase 1)

```bash
npm install
npm run build
npm test
```

Start API and Web in two terminals:

```bash
# Terminal 1 (API on http://127.0.0.1:4000)
npm run dev:api

# Terminal 2 (Web on http://localhost:5173)
npm run dev:web
```

By default in local dev (when `DATABASE_URL` is unset), the API uses a zero-dependency atomic JSON store at `apps/api/data/timelens-dev.json`. To run against PostgreSQL, set `DATABASE_URL` and `JWT_SECRET` (see `apps/api/.env.example`); migrations apply automatically on startup.
