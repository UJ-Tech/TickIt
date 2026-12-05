-- ============================================================================
-- Tickit — 0007 Offline-First Sync, Conflicts, and Audit Logs
-- Apply AFTER 20261206000006_core_work_extras.sql.
-- ============================================================================

-- 1. Add optimistic concurrency `version` column to core syncable tables
alter table public.boards add column if not exists version integer not null default 1;
alter table public.board_columns add column if not exists version integer not null default 1;
alter table public.tasks add column if not exists version integer not null default 1;
alter table public.notes add column if not exists version integer not null default 1;
alter table public.note_checklists add column if not exists version integer not null default 1;
alter table public.task_comments add column if not exists version integer not null default 1;

create or replace function public.bump_record_version()
returns trigger
language plpgsql
as $$
begin
  new.version := old.version + 1;
  return new;
end;
$$;

create trigger boards_bump_version before update on public.boards for each row execute function public.bump_record_version();
create trigger board_columns_bump_version before update on public.board_columns for each row execute function public.bump_record_version();
create trigger tasks_bump_version before update on public.tasks for each row execute function public.bump_record_version();
create trigger notes_bump_version before update on public.notes for each row execute function public.bump_record_version();
create trigger note_checklists_bump_version before update on public.note_checklists for each row execute function public.bump_record_version();
create trigger task_comments_bump_version before update on public.task_comments for each row execute function public.bump_record_version();

-- 2. sync_operations — idempotency ledger for retrying offline clients
create table public.sync_operations (
  id              uuid primary key default gen_random_uuid(),
  workspace_id    uuid not null references public.workspaces (id) on delete cascade,
  user_id         uuid not null default auth.uid() references auth.users (id) on delete cascade,
  idempotency_key text not null check (char_length(trim(idempotency_key)) between 8 and 128),
  entity_type     text not null check (entity_type in ('task', 'note', 'board', 'note_checklist')),
  entity_id       uuid,
  operation       text not null check (operation in ('upsert', 'delete')),
  status          text not null check (status in ('applied', 'conflict')),
  result_payload  jsonb not null default '{}'::jsonb,
  created_at      timestamptz not null default now(),
  unique (workspace_id, user_id, idempotency_key)
);

alter table public.sync_operations enable row level security;

create policy "sync_operations_select_own"
  on public.sync_operations for select to authenticated
  using (public.is_workspace_member(workspace_id) and user_id = auth.uid());

create policy "sync_operations_insert_own"
  on public.sync_operations for insert to authenticated
  with check (
    public.has_workspace_role(workspace_id, array['owner', 'admin', 'member']::public.membership_role[])
    and user_id = auth.uid()
  );

-- 3. sync_changes — ordered change feed for cursor-based pull sync
create table public.sync_changes (
  seq          bigserial primary key,
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  entity_type  text not null check (entity_type in ('task', 'note', 'board', 'note_checklist')),
  entity_id    uuid not null,
  operation    text not null check (operation in ('upsert', 'delete')),
  version      integer not null default 1,
  payload      jsonb not null default '{}'::jsonb,
  actor_id     uuid not null default auth.uid() references auth.users (id),
  created_at   timestamptz not null default now()
);

create index sync_changes_workspace_seq_idx on public.sync_changes (workspace_id, seq asc);

alter table public.sync_changes enable row level security;

create policy "sync_changes_select_member"
  on public.sync_changes for select to authenticated
  using (public.is_workspace_member(workspace_id));

create policy "sync_changes_insert_writer"
  on public.sync_changes for insert to authenticated
  with check (
    public.has_workspace_role(workspace_id, array['owner', 'admin', 'member']::public.membership_role[])
    and actor_id = auth.uid()
  );

-- 4. conflicts — version mismatches recorded for Conflict Review
create table public.conflicts (
  id             uuid primary key default gen_random_uuid(),
  workspace_id   uuid not null references public.workspaces (id) on delete cascade,
  entity_type    text not null check (entity_type in ('task', 'note', 'board', 'note_checklist')),
  entity_id      uuid not null,
  base_version   integer not null,
  server_version integer not null,
  client_payload jsonb not null,
  server_payload jsonb not null,
  status         text not null default 'open' check (status in ('open', 'resolved')),
  resolution     text check (resolution in ('keep_mine', 'keep_theirs', 'keep_both')),
  created_by     uuid not null default auth.uid() references auth.users (id),
  resolved_by    uuid references auth.users (id),
  resolved_at    timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create index conflicts_workspace_status_idx on public.conflicts (workspace_id, status, created_at desc);

create trigger conflicts_set_updated_at
  before update on public.conflicts
  for each row execute function public.set_updated_at();

alter table public.conflicts enable row level security;

create policy "conflicts_select_member"
  on public.conflicts for select to authenticated
  using (public.is_workspace_member(workspace_id));

create policy "conflicts_insert_writer"
  on public.conflicts for insert to authenticated
  with check (
    public.has_workspace_role(workspace_id, array['owner', 'admin', 'member']::public.membership_role[])
    and created_by = auth.uid()
  );

create policy "conflicts_update_writer"
  on public.conflicts for update to authenticated
  using (public.has_workspace_role(workspace_id, array['owner', 'admin', 'member']::public.membership_role[]))
  with check (public.has_workspace_role(workspace_id, array['owner', 'admin', 'member']::public.membership_role[]));

-- 5. audit_logs — append-only workspace activity & security trail
create table public.audit_logs (
  id           uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  actor_id     uuid not null default auth.uid() references auth.users (id),
  action       text not null check (char_length(trim(action)) between 1 and 120),
  entity_type  text not null check (char_length(trim(entity_type)) between 1 and 60),
  entity_id    uuid,
  metadata     jsonb not null default '{}'::jsonb,
  created_at   timestamptz not null default now()
);

create index audit_logs_workspace_created_idx on public.audit_logs (workspace_id, created_at desc);

alter table public.audit_logs enable row level security;

create policy "audit_logs_select_member"
  on public.audit_logs for select to authenticated
  using (public.is_workspace_member(workspace_id));

create policy "audit_logs_insert_member"
  on public.audit_logs for insert to authenticated
  with check (public.is_workspace_member(workspace_id) and actor_id = auth.uid());

-- Grants
grant select, insert on public.sync_operations, public.sync_changes, public.audit_logs to authenticated, service_role;
grant select, insert, update on public.conflicts to authenticated, service_role;
grant usage, select on sequence public.sync_changes_seq_seq to authenticated, service_role;
revoke all on public.sync_operations, public.sync_changes, public.conflicts, public.audit_logs from anon;
