-- ============================================================================
-- Tickit — 0015 Multi-Entity Sync
-- Apply AFTER 20261206000014_account_deletion_and_goals.sql.
--
-- Until now only the sync push endpoint wrote to `sync_changes`, so an online
-- REST edit (note, board, approval, ...) never reached other devices. This
-- migration records every write to a syncable table through triggers, so the
-- REST API and the offline sync endpoint produce the same change feed.
--
-- Entity types are also widened to cover approvals and board columns.
-- ============================================================================

-- 1. Optimistic concurrency for approvals (every other syncable table already
--    gained `version` in 0007).
alter table public.approvals add column if not exists version integer not null default 1;

drop trigger if exists approvals_bump_version on public.approvals;
create trigger approvals_bump_version
  before update on public.approvals
  for each row execute function public.bump_record_version();

-- 2. Widen the entity_type checks so the new change rows are accepted.
alter table public.sync_operations drop constraint if exists sync_operations_entity_type_check;
alter table public.sync_operations add constraint sync_operations_entity_type_check
  check (entity_type in ('task', 'note', 'board', 'board_column', 'note_checklist', 'approval', 'task_comment'));

alter table public.sync_changes drop constraint if exists sync_changes_entity_type_check;
alter table public.sync_changes add constraint sync_changes_entity_type_check
  check (entity_type in ('task', 'note', 'board', 'board_column', 'note_checklist', 'approval', 'task_comment'));

alter table public.conflicts drop constraint if exists conflicts_entity_type_check;
alter table public.conflicts add constraint conflicts_entity_type_check
  check (entity_type in ('task', 'note', 'board', 'board_column', 'note_checklist', 'approval', 'task_comment'));

-- A service-role job (account deletion) can write without a user JWT. Let the
-- change feed record those writes with a null actor instead of aborting.
alter table public.sync_changes alter column actor_id drop not null;

-- 3. Generic change recorder.
--    - INSERT / UPDATE -> upsert, unless a soft delete transition happened.
--    - DELETE          -> delete tombstone (payload carries only the id).
--    - Workspace cascade deletes are skipped: the parent row is already gone.
create or replace function public.record_sync_change()
returns trigger
language plpgsql
as $$
declare
  v_entity_type text;
  v_workspace_id uuid;
  v_entity_id uuid;
  v_operation text := 'upsert';
  v_version integer := 1;
  v_row jsonb;
  v_old_deleted timestamptz;
  v_new_deleted timestamptz;
begin
  v_entity_type := case tg_table_name
    when 'tasks' then 'task'
    when 'notes' then 'note'
    when 'boards' then 'board'
    when 'board_columns' then 'board_column'
    when 'note_checklists' then 'note_checklist'
    when 'approvals' then 'approval'
    when 'task_comments' then 'task_comment'
    else null
  end;

  if v_entity_type is null then
    return coalesce(new, old);
  end if;

  if tg_op = 'DELETE' then
    v_row := to_jsonb(old);
    v_operation := 'delete';
  else
    v_row := to_jsonb(new);
  end if;

  v_workspace_id := (v_row->>'workspace_id')::uuid;
  v_entity_id := (v_row->>'id')::uuid;
  v_version := coalesce((v_row->>'version')::int, 1);

  -- Soft delete: the table keeps the row but the entity leaves every client.
  if tg_op = 'UPDATE' and (v_row ? 'deleted_at') then
    v_new_deleted := nullif(v_row->>'deleted_at', '')::timestamptz;
    v_old_deleted := nullif(to_jsonb(old)->>'deleted_at', '')::timestamptz;

    if v_new_deleted is not null and v_old_deleted is null then
      v_operation := 'delete';
    elsif v_new_deleted is not null then
      -- Already deleted; a second update has nothing left to broadcast.
      return new;
    end if;
  end if;

  if v_workspace_id is null or v_entity_id is null then
    return coalesce(new, old);
  end if;

  -- Workspace deleted (account purge) cascades to these rows after the parent
  -- is gone. Recording a change then would violate the workspace foreign key.
  if not exists (select 1 from public.workspaces w where w.id = v_workspace_id) then
    return coalesce(new, old);
  end if;

  if v_operation = 'delete' then
    v_row := jsonb_build_object('id', v_entity_id);
  end if;

  begin
    insert into public.sync_changes (
      workspace_id,
      entity_type,
      entity_id,
      operation,
      version,
      payload,
      actor_id
    )
    values (
      v_workspace_id,
      v_entity_type,
      v_entity_id,
      v_operation,
      v_version,
      v_row,
      auth.uid()
    );
  exception when foreign_key_violation then
    -- The workspace disappeared mid-cascade; the change feed is moot.
    null;
  end;

  return coalesce(new, old);
end;
$$;

-- 4. Attach the recorder to every syncable table. Trigger names sort after the
--    matching `*_bump_version` and `*_set_updated_at` triggers, so the recorded
--    payload already carries the new version and updated_at.
drop trigger if exists tasks_sync_change on public.tasks;
create trigger tasks_sync_change
  after insert or update or delete on public.tasks
  for each row execute function public.record_sync_change();

drop trigger if exists notes_sync_change on public.notes;
create trigger notes_sync_change
  after insert or update or delete on public.notes
  for each row execute function public.record_sync_change();

drop trigger if exists boards_sync_change on public.boards;
create trigger boards_sync_change
  after insert or update or delete on public.boards
  for each row execute function public.record_sync_change();

drop trigger if exists board_columns_sync_change on public.board_columns;
create trigger board_columns_sync_change
  after insert or update or delete on public.board_columns
  for each row execute function public.record_sync_change();

drop trigger if exists note_checklists_sync_change on public.note_checklists;
create trigger note_checklists_sync_change
  after insert or update or delete on public.note_checklists
  for each row execute function public.record_sync_change();

drop trigger if exists approvals_sync_change on public.approvals;
create trigger approvals_sync_change
  after insert or update or delete on public.approvals
  for each row execute function public.record_sync_change();

drop trigger if exists task_comments_sync_change on public.task_comments;
create trigger task_comments_sync_change
  after insert or update or delete on public.task_comments
  for each row execute function public.record_sync_change();

-- Keep the trigger function internal to the schema; the tables invoke it.
revoke all on function public.record_sync_change() from public;
revoke all on function public.record_sync_change() from anon, authenticated;
