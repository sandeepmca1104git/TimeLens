-- TimeLens — Phase 2 Migration: Categories, Priorities, Planning Queue & Time-Leaks
-- Applies cleanly on top of 0001_init.sql.

CREATE TABLE IF NOT EXISTS planned_tasks (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id        UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title          TEXT NOT NULL,
  notes          TEXT NOT NULL DEFAULT '',
  category_id    UUID REFERENCES categories(id) ON DELETE SET NULL,
  priority       TEXT NOT NULL DEFAULT 'medium'
                 CHECK (priority IN ('high', 'medium', 'low')),
  target_minutes INTEGER CHECK (target_minutes IS NULL OR target_minutes BETWEEN 5 AND 1440),
  planned_date   DATE NOT NULL,
  status         TEXT NOT NULL DEFAULT 'todo'
                 CHECK (status IN ('todo', 'in_progress', 'done', 'skipped')),
  sort_order     INTEGER NOT NULL DEFAULT 0,
  version        INTEGER NOT NULL DEFAULT 1,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at     TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_planned_tasks_user_date
  ON planned_tasks (user_id, planned_date, sort_order)
  WHERE deleted_at IS NULL;

-- Link actual time sessions back to a planned task for Planned vs. Actual analytics (Level 4)
ALTER TABLE time_sessions
  ADD COLUMN IF NOT EXISTS planned_task_id UUID REFERENCES planned_tasks(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_sessions_planned_task
  ON time_sessions (planned_task_id)
  WHERE planned_task_id IS NOT NULL AND deleted_at IS NULL;
