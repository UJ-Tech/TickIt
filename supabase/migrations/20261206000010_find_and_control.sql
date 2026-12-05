-- ============================================================================
-- Tickit — 0010 Find & Control (files, export_jobs, deletion_jobs, search)
-- Apply AFTER 20261206000009_automation.sql.
-- ============================================================================

-- 1. Full-text search indexes on tasks and notes
create index if not exists tasks_search_idx
  on public.tasks
  using gin (to_tsvector('english', coalesce(title, '') || ' ' || coalesce(description, '')))
  where deleted_at is null;

create index if not exists notes_search_idx
  on public.notes
  using gin (to_tsvector('english', coalesce(title, '') || ' ' || coalesce(content, '')))
  where deleted_at is null;

-- 2. files (metadata + scan status for Supabase Storage attachments)
create table public.files (
  id           uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  task_id      uuid,
  note_id      uuid,
  uploaded_by  uuid not null default auth.uid() references auth.users (id),
  file_name    text not null check (char_length(trim(file_name)) between 1 and 255),
  mime_type    text not null check (char_length(trim(mime_type)) between 1 and 120),
  size_bytes   bigint not null check (size_bytes >= 0 and size_bytes <= 52428800),
  storage_path text not null check (char_length(trim(storage_path)) between 1 and 500),
  scan_status  text not null default 'pending' check (scan_status in ('pending', 'clean', 'infected')),
  created_at   timestamptz not null default now(),
  deleted_at   timestamptz,
  foreign key (task_id, workspace_id) references public.tasks (id, workspace_id) on delete set null,
  foreign key (note_id, workspace_id) references public.notes (id, workspace_id) on delete set null
);

create index files_workspace_idx on public.files (workspace_id, created_at desc) where deleted_at is null;

alter table public.files enable row level security;

create policy "files_select_member" on public.files for select to authenticated
  using (public.is_workspace_member(workspace_id) and deleted_at is null);
create policy "files_insert_writer" on public.files for insert to authenticated
  with check (public.has_workspace_role(workspace_id, array['owner', 'admin', 'member']::public.membership_role[]) and uploaded_by = auth.uid());
create policy "files_update_writer" on public.files for update to authenticated
  using (public.has_workspace_role(workspace_id, array['owner', 'admin', 'member']::public.membership_role[]) and deleted_at is null)
  with check (public.has_workspace_role(workspace_id, array['owner', 'admin', 'member']::public.membership_role[]));

-- 3. export_jobs (user-scoped personal archive exports)
create table public.export_jobs (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  format       text not null default 'json' check (format in ('json', 'markdown', 'csv')),
  status       text not null default 'ready' check (status in ('queued', 'ready', 'failed')),
  payload      jsonb,
  created_at   timestamptz not null default now(),
  completed_at timestamptz
);

create index export_jobs_user_idx on public.export_jobs (user_id, created_at desc);

alter table public.export_jobs enable row level security;

create policy "export_jobs_select_own" on public.export_jobs for select to authenticated
  using (user_id = auth.uid());
create policy "export_jobs_insert_own" on public.export_jobs for insert to authenticated
  with check (user_id = auth.uid());

-- 4. deletion_jobs (delayed, reversible account deletion)
create table public.deletion_jobs (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  status        text not null default 'scheduled' check (status in ('scheduled', 'cancelled', 'completed')),
  reason        text check (reason is null or char_length(reason) <= 500),
  scheduled_for timestamptz not null,
  cancelled_at  timestamptz,
  created_at    timestamptz not null default now()
);

create index deletion_jobs_user_idx on public.deletion_jobs (user_id, created_at desc);

alter table public.deletion_jobs enable row level security;

create policy "deletion_jobs_select_own" on public.deletion_jobs for select to authenticated
  using (user_id = auth.uid());
create policy "deletion_jobs_insert_own" on public.deletion_jobs for insert to authenticated
  with check (user_id = auth.uid());
create policy "deletion_jobs_update_own" on public.deletion_jobs for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

grant select, insert, update on public.files, public.deletion_jobs to authenticated, service_role;
grant select, insert on public.export_jobs to authenticated, service_role;
revoke all on public.files, public.export_jobs, public.deletion_jobs from anon;
