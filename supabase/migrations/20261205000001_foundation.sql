-- ============================================================================
-- Tickit — 0001 Foundation
-- Phase 1a of 3. Apply FIRST, then 0002, then 0003.
--
-- Contains: shared enums, the updated_at trigger helper, and the permission
-- helper functions that every RLS policy in later phases uses.
--
-- Works with both Supabase key systems (publishable/secret and legacy
-- anon/service_role). `auth.uid()` reads the `sub` claim of the Supabase JWT,
-- so it is set only when the request carries a user's access token.
--
-- Requires PostgreSQL 14+ (Supabase runs 15/17). gen_random_uuid() and
-- sha256() are built in, so no extension is required.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Shared enum types
-- ----------------------------------------------------------------------------

create type public.workspace_kind as enum ('personal', 'team');
create type public.membership_role as enum ('owner', 'admin', 'member', 'guest');
create type public.membership_status as enum ('active', 'invited', 'removed');

-- ----------------------------------------------------------------------------
-- updated_at helper: attach `before update` to every table that has the column
-- ----------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- Permission helpers
--
-- SECURITY DEFINER so RLS policies can call them without recursing into the
-- policies of `memberships` (recursion = "infinite recursion detected in
-- policy" at query time). All read auth.uid() and return false when the
-- caller is not signed in.
-- ----------------------------------------------------------------------------

create or replace function public.is_workspace_member(p_workspace_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.memberships
    where workspace_id = p_workspace_id
      and user_id = auth.uid()
      and status = 'active'
  );
$$;

create or replace function public.has_workspace_role(
  p_workspace_id uuid,
  p_roles public.membership_role[]
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.memberships
    where workspace_id = p_workspace_id
      and user_id = auth.uid()
      and status = 'active'
      and role = any (p_roles)
  );
$$;

-- True when the caller and p_user share at least one active workspace.
-- Lets teammates see each other's profile row (name, avatar).
create or replace function public.shares_workspace(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.memberships mine
    join public.memberships theirs
      on theirs.workspace_id = mine.workspace_id
     and theirs.user_id = p_user
     and theirs.status = 'active'
    where mine.user_id = auth.uid()
      and mine.status = 'active'
  );
$$;

-- Only signed-in users may call these; they are used inside RLS policies.
revoke all on function public.is_workspace_member(uuid) from public, anon;
revoke all on function public.has_workspace_role(uuid, public.membership_role[]) from public, anon;
revoke all on function public.shares_workspace(uuid) from public, anon;

grant execute on function public.is_workspace_member(uuid) to authenticated, service_role;
grant execute on function public.has_workspace_role(uuid, public.membership_role[]) to authenticated, service_role;
grant execute on function public.shares_workspace(uuid) to authenticated, service_role;
