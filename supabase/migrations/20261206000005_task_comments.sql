-- ============================================================================
-- Tickit — 0005 Task Comments (One-level threaded replies)
-- Apply AFTER 20261206000004_core_work.sql.
-- ============================================================================

-- 1. Table
create table public.task_comments (
  id                uuid primary key default gen_random_uuid(),
  workspace_id      uuid not null references public.workspaces (id) on delete cascade,
  task_id           uuid not null,
  user_id           uuid not null default auth.uid() references auth.users (id) on delete cascade,
  parent_comment_id uuid,
  content           text not null check (char_length(trim(content)) between 1 and 4000),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  deleted_at        timestamptz,
  unique (id, task_id, workspace_id),
  check (parent_comment_id is null or parent_comment_id <> id),
  foreign key (task_id, workspace_id)
    references public.tasks (id, workspace_id) on delete cascade,
  foreign key (parent_comment_id, task_id, workspace_id)
    references public.task_comments (id, task_id, workspace_id) on delete cascade
);

create index task_comments_task_idx
  on public.task_comments (task_id, created_at asc) where deleted_at is null;
create index task_comments_parent_idx
  on public.task_comments (parent_comment_id) where deleted_at is null;

-- 2. SECURITY DEFINER helper (explicitly owned by postgres, safe search_path)
create or replace function public.is_valid_top_level_comment(
  p_comment_id uuid,
  p_task_id uuid,
  p_workspace_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select public.is_workspace_member(p_workspace_id)
    and exists (
      select 1
      from public.task_comments
      where id = p_comment_id
        and task_id = p_task_id
        and workspace_id = p_workspace_id
        and parent_comment_id is null
        and deleted_at is null
    );
$$;

alter function public.is_valid_top_level_comment(uuid, uuid, uuid) owner to postgres;
revoke all on function public.is_valid_top_level_comment(uuid, uuid, uuid) from public, anon;
grant execute on function public.is_valid_top_level_comment(uuid, uuid, uuid) to authenticated, service_role;

-- 3. Immutable-field + strict moderation-only guard trigger
create or replace function public.guard_task_comments_immutable()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
begin
  if new.id is distinct from old.id then
    raise exception 'id_is_immutable';
  end if;
  if new.workspace_id is distinct from old.workspace_id then
    raise exception 'workspace_id_is_immutable';
  end if;
  if new.task_id is distinct from old.task_id then
    raise exception 'task_id_is_immutable';
  end if;
  if new.user_id is distinct from old.user_id then
    raise exception 'user_id_is_immutable';
  end if;
  if new.parent_comment_id is distinct from old.parent_comment_id then
    raise exception 'parent_comment_id_is_immutable';
  end if;
  if new.created_at is distinct from old.created_at then
    raise exception 'created_at_is_immutable';
  end if;

  -- Non-author (owner/admin moderation): may only set deleted_at (updated_at is maintained by set_updated_at)
  if auth.uid() is distinct from old.user_id then
    if new.content is distinct from old.content then
      raise exception 'only_author_can_edit_content';
    end if;
    if new.deleted_at is null then
      raise exception 'moderation_requires_soft_delete';
    end if;
  end if;

  return new;
end;
$$;

create trigger task_comments_set_updated_at
  before update on public.task_comments
  for each row execute function public.set_updated_at();

create trigger task_comments_guard_immutable
  before update on public.task_comments
  for each row execute function public.guard_task_comments_immutable();

alter table public.task_comments enable row level security;

-- 4. RLS Policies
create policy "task_comments_select_member"
  on public.task_comments for select to authenticated
  using (
    public.is_workspace_member(workspace_id)
    and deleted_at is null
    and exists (
      select 1 from public.tasks t
      where t.id = task_comments.task_id
        and t.workspace_id = task_comments.workspace_id
        and t.deleted_at is null
    )
  );

create policy "task_comments_insert_writer"
  on public.task_comments for insert to authenticated
  with check (
    public.has_workspace_role(workspace_id, array['owner', 'admin', 'member']::public.membership_role[])
    and user_id = auth.uid()
    and exists (
      select 1 from public.tasks t
      where t.id = task_comments.task_id
        and t.workspace_id = task_comments.workspace_id
        and t.deleted_at is null
    )
    and (
      parent_comment_id is null
      or public.is_valid_top_level_comment(parent_comment_id, task_id, workspace_id)
    )
  );

-- Author: edit content or soft-delete
create policy "task_comments_update_author"
  on public.task_comments for update to authenticated
  using (
    public.has_workspace_role(workspace_id, array['owner', 'admin', 'member']::public.membership_role[])
    and user_id = auth.uid()
    and deleted_at is null
    and exists (
      select 1 from public.tasks t
      where t.id = task_comments.task_id
        and t.workspace_id = task_comments.workspace_id
        and t.deleted_at is null
    )
  )
  with check (
    public.has_workspace_role(workspace_id, array['owner', 'admin', 'member']::public.membership_role[])
    and user_id = auth.uid()
  );

-- Owner/admin: soft-delete another user's comment (content edit blocked by trigger)
create policy "task_comments_soft_delete_admin"
  on public.task_comments for update to authenticated
  using (
    public.has_workspace_role(workspace_id, array['owner', 'admin']::public.membership_role[])
    and deleted_at is null
    and exists (
      select 1 from public.tasks t
      where t.id = task_comments.task_id
        and t.workspace_id = task_comments.workspace_id
        and t.deleted_at is null
    )
  )
  with check (
    public.has_workspace_role(workspace_id, array['owner', 'admin']::public.membership_role[])
    and deleted_at is not null
  );

create policy "task_comments_delete_admin"
  on public.task_comments for delete to authenticated
  using (
    public.has_workspace_role(workspace_id, array['owner', 'admin']::public.membership_role[])
    and exists (
      select 1 from public.tasks t
      where t.id = task_comments.task_id
        and t.workspace_id = task_comments.workspace_id
        and t.deleted_at is null
    )
  );

grant select, insert, update, delete on public.task_comments to authenticated, service_role;
revoke all on public.task_comments from anon;

