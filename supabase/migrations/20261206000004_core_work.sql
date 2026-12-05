-- ============================================================================
-- Tickit — 0004a Core Work (Part A: boards, board_columns, tasks, notes)
-- Apply AFTER 0003_workspaces.sql. Requires PostgreSQL 15+ (Supabase default).
-- ============================================================================

create or replace function public.guard_core_work_immutable()
returns trigger
language plpgsql
as $$
begin
  if new.id is distinct from old.id then
    raise exception 'id_is_immutable';
  end if;
  if new.workspace_id is distinct from old.workspace_id then
    raise exception 'workspace_id_is_immutable';
  end if;
  if new.created_at is distinct from old.created_at then
    raise exception 'created_at_is_immutable';
  end if;
  if tg_table_name in ('boards', 'tasks', 'notes') and new.created_by is distinct from old.created_by then
    raise exception 'created_by_is_immutable';
  end if;
  return new;
end;
$$;

-- 1. boards
create table public.boards (
  id           uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  title        text not null check (char_length(title) between 1 and 120),
  description  text,
  kind         text not null default 'kanban' check (kind in ('kanban', 'matrix', 'list')),
  created_by   uuid not null default auth.uid() references auth.users (id),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  deleted_at   timestamptz,
  unique (id, workspace_id)
);

create index boards_workspace_active_idx on public.boards (workspace_id) where deleted_at is null;
create trigger boards_set_updated_at before update on public.boards for each row execute function public.set_updated_at();
create trigger boards_guard_immutable before update on public.boards for each row execute function public.guard_core_work_immutable();
alter table public.boards enable row level security;

create policy "boards_select_member" on public.boards for select to authenticated
  using (public.is_workspace_member(workspace_id) and deleted_at is null);
create policy "boards_insert_writer" on public.boards for insert to authenticated
  with check (public.has_workspace_role(workspace_id, array['owner', 'admin', 'member']::public.membership_role[]) and created_by = auth.uid());
create policy "boards_update_writer" on public.boards for update to authenticated
  using (public.has_workspace_role(workspace_id, array['owner', 'admin', 'member']::public.membership_role[]) and deleted_at is null)
  with check (public.has_workspace_role(workspace_id, array['owner', 'admin', 'member']::public.membership_role[]));
create policy "boards_delete_admin" on public.boards for delete to authenticated
  using (public.has_workspace_role(workspace_id, array['owner', 'admin']::public.membership_role[]));

-- 2. board_columns
create table public.board_columns (
  id           uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  board_id     uuid not null,
  title        text not null check (char_length(title) between 1 and 80),
  position     int not null default 0,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  deleted_at   timestamptz,
  unique (id, workspace_id),
  unique (id, board_id, workspace_id),
  foreign key (board_id, workspace_id) references public.boards (id, workspace_id) on delete cascade
);

create index board_columns_board_idx on public.board_columns (board_id, position) where deleted_at is null;
create trigger board_columns_set_updated_at before update on public.board_columns for each row execute function public.set_updated_at();
create trigger board_columns_guard_immutable before update on public.board_columns for each row execute function public.guard_core_work_immutable();
alter table public.board_columns enable row level security;

create policy "board_columns_select_member" on public.board_columns for select to authenticated
  using (public.is_workspace_member(workspace_id) and deleted_at is null);
create policy "board_columns_insert_writer" on public.board_columns for insert to authenticated
  with check (
    public.has_workspace_role(workspace_id, array['owner', 'admin', 'member']::public.membership_role[])
    and exists (
      select 1 from public.boards b
      where b.id = board_columns.board_id and b.workspace_id = board_columns.workspace_id and b.deleted_at is null
    )
  );
create policy "board_columns_update_writer" on public.board_columns for update to authenticated
  using (public.has_workspace_role(workspace_id, array['owner', 'admin', 'member']::public.membership_role[]) and deleted_at is null)
  with check (
    public.has_workspace_role(workspace_id, array['owner', 'admin', 'member']::public.membership_role[])
    and exists (
      select 1 from public.boards b
      where b.id = board_columns.board_id and b.workspace_id = board_columns.workspace_id and b.deleted_at is null
    )
  );
create policy "board_columns_delete_admin" on public.board_columns for delete to authenticated
  using (public.has_workspace_role(workspace_id, array['owner', 'admin']::public.membership_role[]));

-- 3. tasks
create table public.tasks (
  id           uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  board_id     uuid,
  column_id    uuid,
  title        text not null check (char_length(title) between 1 and 240),
  description  text,
  status       text not null default 'inbox' check (status in ('inbox', 'todo', 'in_progress', 'done', 'archived')),
  priority     text not null default 'medium' check (priority in ('low', 'medium', 'high', 'urgent')),
  due_at       timestamptz,
  position     int not null default 0,
  created_by   uuid not null default auth.uid() references auth.users (id),
  assigned_to  uuid references auth.users (id),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  deleted_at   timestamptz,
  unique (id, workspace_id),
  check (column_id is null or board_id is not null),
  foreign key (board_id, workspace_id) references public.boards (id, workspace_id) on delete set null (board_id),
  foreign key (column_id, board_id, workspace_id) references public.board_columns (id, board_id, workspace_id) on delete set null (column_id)
);

create index tasks_workspace_active_idx on public.tasks (workspace_id, status) where deleted_at is null;
create index tasks_board_idx on public.tasks (board_id) where deleted_at is null;
create index tasks_assigned_idx on public.tasks (assigned_to) where deleted_at is null;
create trigger tasks_set_updated_at before update on public.tasks for each row execute function public.set_updated_at();
create trigger tasks_guard_immutable before update on public.tasks for each row execute function public.guard_core_work_immutable();
alter table public.tasks enable row level security;

create policy "tasks_select_member" on public.tasks for select to authenticated
  using (public.is_workspace_member(workspace_id) and deleted_at is null);

create policy "tasks_insert_writer" on public.tasks for insert to authenticated
  with check (
    public.has_workspace_role(workspace_id, array['owner', 'admin', 'member']::public.membership_role[])
    and created_by = auth.uid()
    and (assigned_to is null or exists (
      select 1 from public.memberships m
      where m.workspace_id = tasks.workspace_id and m.user_id = tasks.assigned_to and m.status = 'active'
    ))
    and (board_id is null or exists (
      select 1 from public.boards b
      where b.id = tasks.board_id and b.workspace_id = tasks.workspace_id and b.deleted_at is null
    ))
    and (column_id is null or exists (
      select 1 from public.board_columns c
      where c.id = tasks.column_id and c.board_id = tasks.board_id and c.workspace_id = tasks.workspace_id and c.deleted_at is null
    ))
  );

create policy "tasks_update_writer" on public.tasks for update to authenticated
  using (public.has_workspace_role(workspace_id, array['owner', 'admin', 'member']::public.membership_role[]) and deleted_at is null)
  with check (
    public.has_workspace_role(workspace_id, array['owner', 'admin', 'member']::public.membership_role[])
    and (assigned_to is null or exists (
      select 1 from public.memberships m
      where m.workspace_id = tasks.workspace_id and m.user_id = tasks.assigned_to and m.status = 'active'
    ))
    and (board_id is null or exists (
      select 1 from public.boards b
      where b.id = tasks.board_id and b.workspace_id = tasks.workspace_id and b.deleted_at is null
    ))
    and (column_id is null or exists (
      select 1 from public.board_columns c
      where c.id = tasks.column_id and c.board_id = tasks.board_id and c.workspace_id = tasks.workspace_id and c.deleted_at is null
    ))
  );

create policy "tasks_delete_admin" on public.tasks for delete to authenticated
  using (public.has_workspace_role(workspace_id, array['owner', 'admin']::public.membership_role[]));

-- Board soft-delete cascade: soft-delete columns, detach active tasks
create or replace function public.handle_board_soft_delete()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.board_columns
  set deleted_at = new.deleted_at
  where board_id = new.id
    and workspace_id = new.workspace_id
    and deleted_at is null;

  update public.tasks
  set board_id = null,
      column_id = null
  where board_id = new.id
    and workspace_id = new.workspace_id
    and deleted_at is null;

  return new;
end;
$$;

-- Prevent direct invocation by application roles.
-- The trigger can still execute this function.
REVOKE ALL ON FUNCTION public.handle_board_soft_delete() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.handle_board_soft_delete() FROM anon, authenticated;

create trigger on_board_soft_deleted
  after update of deleted_at on public.boards
  for each row
  when (old.deleted_at is null and new.deleted_at is not null)
  execute function public.handle_board_soft_delete();

-- 4. notes
create table public.notes (
  id           uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  title        text not null check (char_length(title) between 1 and 200),
  content      text not null default '',
  created_by   uuid not null default auth.uid() references auth.users (id),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  deleted_at   timestamptz,
  unique (id, workspace_id)
);

create index notes_workspace_active_idx on public.notes (workspace_id) where deleted_at is null;
create trigger notes_set_updated_at before update on public.notes for each row execute function public.set_updated_at();
create trigger notes_guard_immutable before update on public.notes for each row execute function public.guard_core_work_immutable();
alter table public.notes enable row level security;

create policy "notes_select_member" on public.notes for select to authenticated
  using (public.is_workspace_member(workspace_id) and deleted_at is null);
create policy "notes_insert_writer" on public.notes for insert to authenticated
  with check (public.has_workspace_role(workspace_id, array['owner', 'admin', 'member']::public.membership_role[]) and created_by = auth.uid());
create policy "notes_update_writer" on public.notes for update to authenticated
  using (public.has_workspace_role(workspace_id, array['owner', 'admin', 'member']::public.membership_role[]) and deleted_at is null)
  with check (public.has_workspace_role(workspace_id, array['owner', 'admin', 'member']::public.membership_role[]));
create policy "notes_delete_admin" on public.notes for delete to authenticated
  using (public.has_workspace_role(workspace_id, array['owner', 'admin']::public.membership_role[]));

grant select, insert, update, delete on public.boards, public.board_columns, public.tasks, public.notes to authenticated, service_role;
revoke all on public.boards, public.board_columns, public.tasks, public.notes from anon;

