-- ============================================================================
-- Tickit — 0012 Workspace owner visibility
--
-- Fixes 400 `create_failed` on every POST /api/workspaces.
--
-- `INSERT ... RETURNING` (what supabase-js `.insert(...).select().single()`
-- sends) evaluates the table's SELECT policies on the new row as part of the
-- same statement/snapshot. The owner membership is written by the AFTER INSERT
-- trigger `handle_new_workspace()`, which fires at the end of the statement, so
-- at RETURNING time `is_workspace_member(id)` is still false and the new row is
-- invisible. PostgREST then fails the insert with 42501 and the API maps it to
-- 400 create_failed.
--
-- An owner must be able to read their own workspace regardless of when the
-- membership row lands, so widen the SELECT policy instead of reordering the
-- insert.
-- ============================================================================

drop policy if exists "workspaces_select_member" on public.workspaces;

create policy "workspaces_select_member"
  on public.workspaces for select
  to authenticated
  using (owner_id = auth.uid() or public.is_workspace_member(id));
