-- ============================================================================
-- Tickit — 0014 Account deletion lifecycle and personal focus goals
-- Apply AFTER 0013.
--
-- A deletion request is a reversible, dated server record. The privileged
-- worker consumes due jobs and removes the Auth user; it is deliberately not
-- performed in the request that the user taps.
-- ============================================================================

alter table public.profiles
  add column if not exists deletion_requested_at timestamptz,
  add column if not exists deletion_scheduled_for timestamptz;

alter table public.profiles
  drop constraint if exists profiles_deletion_schedule_check;

alter table public.profiles
  add constraint profiles_deletion_schedule_check check (
    (deletion_requested_at is null and deletion_scheduled_for is null)
    or (
      deletion_requested_at is not null
      and deletion_scheduled_for is not null
      and deletion_scheduled_for > deletion_requested_at
    )
  );

create index if not exists profiles_deletion_due_idx
  on public.profiles (deletion_scheduled_for)
  where deletion_requested_at is not null and deleted_at is null;

-- A person owns this target. It is intentionally separate from their focus
-- cadence: cadence sets an interval; this is the amount they want to log.
alter table public.user_preferences
  add column if not exists daily_focus_minutes_goal integer not null default 60
    check (daily_focus_minutes_goal between 5 and 480);

-- Keep an operational history of the deletion job. `processing` prevents a
-- second worker from winning the same job; `failed` is retried by the next
-- scheduled invocation and is visible to support tooling.
alter table public.deletion_jobs
  add column if not exists processing_at timestamptz,
  add column if not exists completed_at timestamptz,
  add column if not exists failed_at timestamptz,
  add column if not exists failure_code text,
  add column if not exists attempt_count integer not null default 0;

alter table public.deletion_jobs
  drop constraint if exists deletion_jobs_status_check;

alter table public.deletion_jobs
  add constraint deletion_jobs_status_check
  check (status in ('scheduled', 'processing', 'cancelled', 'completed', 'failed'));

create index if not exists deletion_jobs_due_idx
  on public.deletion_jobs (scheduled_for)
  where status in ('scheduled', 'failed');
