-- TimeLens — Phase 1 Production Schema (PostgreSQL 14+)
-- Principal Design invariants:
--   1. Server-authoritative UTC timestamptz (never store ticking elapsed seconds)
--   2. Partial unique index enforces at most ONE active session per user across all devices
--   3. Client-generated UUID PKs, soft deletes (deleted_at), version & updated_at for offline sync
--   4. Timezone snapshot per session for accurate DST & midnight-splitting analytics
--   5. Idempotency keys table prevents duplicate mutations on flaky mobile retries

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS users (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email          TEXT NOT NULL,
  password_hash  TEXT NOT NULL,
  display_name   TEXT NOT NULL,
  timezone       TEXT NOT NULL DEFAULT 'UTC',
  theme          TEXT NOT NULL DEFAULT 'crisp-focus'
                 CHECK (theme IN ('crisp-focus', 'deep-slate', 'warm-paper')),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at     TIMESTAMPTZ
);

CREATE UNIQUE INDEX IF NOT EXISTS uniq_users_email_active
  ON users (LOWER(email))
  WHERE deleted_at IS NULL;

-- Forward-compatible schema anchor for Phase 2 (Categories separated from Priority)
CREATE TABLE IF NOT EXISTS categories (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id        UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name           TEXT NOT NULL,
  kind           TEXT NOT NULL DEFAULT 'productive'
                 CHECK (kind IN ('productive', 'maintenance', 'leak')),
  color_token    TEXT NOT NULL DEFAULT 'indigo',
  is_default     BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order     INTEGER NOT NULL DEFAULT 0,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  archived_at    TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_categories_user
  ON categories (user_id, sort_order)
  WHERE archived_at IS NULL;

CREATE TABLE IF NOT EXISTS time_sessions (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id        UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  activity_name  TEXT NOT NULL DEFAULT '',
  notes          TEXT NOT NULL DEFAULT '',
  category_id    UUID REFERENCES categories(id) ON DELETE SET NULL,
  priority       TEXT CHECK (priority IN ('high', 'medium', 'low')),
  started_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ended_at       TIMESTAMPTZ,
  timezone       TEXT NOT NULL DEFAULT 'UTC',
  focus_quality  SMALLINT CHECK (focus_quality BETWEEN 1 AND 5),
  energy_mood    TEXT CHECK (energy_mood IN (
                   'energized', 'focused', 'neutral', 'tired', 'drained', 'scattered'
                 )),
  source         TEXT NOT NULL DEFAULT 'web'
                 CHECK (source IN ('web', 'android', 'ios', 'pomodoro', 'countdown')),
  version        INTEGER NOT NULL DEFAULT 1,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at     TIMESTAMPTZ,
  CONSTRAINT chk_session_end_after_start
    CHECK (ended_at IS NULL OR ended_at >= started_at)
);

-- Critical multi-device invariant: max 1 running timer per user
CREATE UNIQUE INDEX IF NOT EXISTS uniq_active_session_per_user
  ON time_sessions (user_id)
  WHERE ended_at IS NULL AND deleted_at IS NULL;

-- Fast timeline & analytics queries
CREATE INDEX IF NOT EXISTS idx_sessions_user_started
  ON time_sessions (user_id, started_at DESC)
  WHERE deleted_at IS NULL;

-- Fast incremental delta sync for Capacitor Android/iOS
CREATE INDEX IF NOT EXISTS idx_sessions_user_updated
  ON time_sessions (user_id, updated_at DESC);

-- Idempotency keys for safe retries on mobile networks
CREATE TABLE IF NOT EXISTS idempotency_keys (
  user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  key             TEXT NOT NULL,
  method          TEXT NOT NULL,
  path            TEXT NOT NULL,
  status_code     INTEGER NOT NULL,
  response_body   JSONB NOT NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, key)
);

CREATE INDEX IF NOT EXISTS idx_idempotency_created
  ON idempotency_keys (created_at);
