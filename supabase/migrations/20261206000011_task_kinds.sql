-- ============================================================================
-- Tickit — 0011 Task Kinds & Structured Metadata
-- Apply AFTER 20261206000010_find_and_control.sql.
-- Supports task, focus, meeting (meeting_url/location), and deadline (deliverable).
-- ============================================================================

alter table public.tasks
  add column if not exists kind text not null default 'task'
    check (kind in ('task', 'focus', 'meeting', 'deadline')),
  add column if not exists duration_minutes integer not null default 30
    check (duration_minutes between 5 and 480),
  add column if not exists metadata jsonb not null default '{}'::jsonb;

create index if not exists tasks_workspace_kind_idx
  on public.tasks (workspace_id, kind)
  where deleted_at is null;
