-- ============================================================================
-- Tickit — 0006 Core Work Extras (note_checklists, approvals, focus_sessions)
-- Apply AFTER 20261206000004_core_work.sql.
-- ============================================================================

-- 1. note_checklists
create table public.note_checklists (
  id             uuid primary key default gen_random_uuid(),
  workspace_id   uuid not null references public.workspaces (id) on delete cascade,
  note_id        uuid not null,
  label          text not null check (char_length(trim(label)) between 1 and 300),
  checked        boolean not null default false,
  position       integer not null default 0 check (position >= 0),
  linked_task_id uuid,
  created_by     uuid not null default auth.uid() references auth.users (id),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  deleted_at     timestamptz,
  foreign key (note_id, workspace_id)
    references public.notes (id, workspace_id) on delete cascade,
  foreign key (linked_task_id, workspace_id)
    references public.tasks (id, workspace_id) on delete set null
);

create index note_checklists_note_idx
  on public.note_checklists (note_id, position asc, created_at asc)
  where deleted_at is null;

create trigger note_checklists_set_updated_at
  before update on public.note_checklists
  for each row execute function public.set_updated_at();

create trigger note_checklists_guard_immutable
  before update on public.note_checklists
  for each row execute function public.guard_core_work_immutable();

alter table public.note_checklists enable row level security;

create policy "note_checklists_select_member"
  on public.note_checklists for select to authenticated
  using (public.is_workspace_member(workspace_id) and deleted_at is null);

create policy "note_checklists_insert_writer"
  on public.note_checklists for insert to authenticated
  with check (
    public.has_workspace_role(workspace_id, array['owner', 'admin', 'member']::public.membership_role[])
    and created_by = auth.uid()
  );

create policy "note_checklists_update_writer"
  on public.note_checklists for update to authenticated
  using (
    public.has_workspace_role(workspace_id, array['owner', 'admin', 'member']::public.membership_role[])
    and deleted_at is null
  )
  with check (
    public.has_workspace_role(workspace_id, array['owner', 'admin', 'member']::public.membership_role[])
  );

create policy "note_checklists_delete_admin"
  on public.note_checklists for delete to authenticated
  using (public.has_workspace_role(workspace_id, array['owner', 'admin']::public.membership_role[]));

-- 2. approvals
create table public.approvals (
  id           uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  target_type  text not null check (target_type in ('task', 'note')),
  target_id    uuid not null,
  requested_by uuid not null default auth.uid() references auth.users (id),
  approver_id  uuid references auth.users (id),
  status       text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  note         text check (note is null or char_length(note) <= 2000),
  decided_by   uuid references auth.users (id),
  decided_at   timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index approvals_workspace_status_idx
  on public.approvals (workspace_id, status, created_at desc);

create trigger approvals_set_updated_at
  before update on public.approvals
  for each row execute function public.set_updated_at();

create trigger approvals_guard_immutable
  before update on public.approvals
  for each row execute function public.guard_core_work_immutable();

alter table public.approvals enable row level security;

create policy "approvals_select_member"
  on public.approvals for select to authenticated
  using (public.is_workspace_member(workspace_id));

create policy "approvals_insert_writer"
  on public.approvals for insert to authenticated
  with check (
    public.has_workspace_role(workspace_id, array['owner', 'admin', 'member']::public.membership_role[])
    and requested_by = auth.uid()
  );

create policy "approvals_update_writer"
  on public.approvals for update to authenticated
  using (
    public.has_workspace_role(workspace_id, array['owner', 'admin', 'member']::public.membership_role[])
  )
  with check (
    public.has_workspace_role(workspace_id, array['owner', 'admin', 'member']::public.membership_role[])
  );

create policy "approvals_delete_admin"
  on public.approvals for delete to authenticated
  using (public.has_workspace_role(workspace_id, array['owner', 'admin']::public.membership_role[]));

-- 3. focus_sessions
create table public.focus_sessions (
  id              uuid primary key default gen_random_uuid(),
  workspace_id    uuid not null references public.workspaces (id) on delete cascade,
  user_id         uuid not null default auth.uid() references auth.users (id) on delete cascade,
  task_id         uuid,
  planned_minutes integer not null default 25 check (planned_minutes between 1 and 240),
  actual_seconds  integer not null default 0 check (actual_seconds >= 0),
  status          text not null default 'active' check (status in ('active', 'paused', 'completed', 'abandoned')),
  started_at      timestamptz not null default now(),
  ended_at        timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  foreign key (task_id, workspace_id)
    references public.tasks (id, workspace_id) on delete set null
);

create index focus_sessions_workspace_user_idx
  on public.focus_sessions (workspace_id, user_id, started_at desc);

create trigger focus_sessions_set_updated_at
  before update on public.focus_sessions
  for each row execute function public.set_updated_at();

create trigger focus_sessions_guard_immutable
  before update on public.focus_sessions
  for each row execute function public.guard_core_work_immutable();

alter table public.focus_sessions enable row level security;

create policy "focus_sessions_select_member"
  on public.focus_sessions for select to authenticated
  using (public.is_workspace_member(workspace_id));

create policy "focus_sessions_insert_own"
  on public.focus_sessions for insert to authenticated
  with check (
    public.is_workspace_member(workspace_id)
    and user_id = auth.uid()
  );

create policy "focus_sessions_update_own"
  on public.focus_sessions for update to authenticated
  using (
    public.is_workspace_member(workspace_id)
    and user_id = auth.uid()
  )
  with check (
    public.is_workspace_member(workspace_id)
    and user_id = auth.uid()
  );

create policy "focus_sessions_delete_own"
  on public.focus_sessions for delete to authenticated
  using (
    public.is_workspace_member(workspace_id)
    and user_id = auth.uid()
  );

-- Grants
grant select, insert, update, delete on public.note_checklists, public.approvals, public.focus_sessions to authenticated, service_role;
revoke all on public.note_checklists, public.approvals, public.focus_sessions from anon;
