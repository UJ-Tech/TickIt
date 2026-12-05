-- ============================================================================
-- Tickit — 0003 Workspaces
-- Phase 1c of 3. Apply AFTER 0002.
--
-- The workspace boundary. Per BACKEND_WIRING.md §5:
--   "Every task, note, board, message, rule, file, and audit row carries a
--    workspaceId. If a row does not belong to a workspace the person can
--    access, the API must behave as if it does not exist."
--
-- Tables: workspaces, memberships, invites, connections
-- RPCs:   accept_invite(token), leave_workspace(workspace_id)
-- Also adds the teammate-visibility policy on profiles.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- workspaces — personal (private, single member) or team (shared)
-- ----------------------------------------------------------------------------

create table public.workspaces (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(name) between 1 and 80),
  kind       public.workspace_kind not null default 'team',
  owner_id   uuid not null default auth.uid() references auth.users (id),
  icon       text,
  settings   jsonb not null default '{}'::jsonb,   -- focus cadence overrides, approvalRequired, etc.
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz                            -- soft delete; owner-only, delayed
);

create index workspaces_owner_id_idx on public.workspaces (owner_id);

-- One private Personal workspace per owner (team workspaces are unlimited).
create unique index workspaces_one_personal_per_owner
  on public.workspaces (owner_id)
  where kind = 'personal' and deleted_at is null;

create trigger workspaces_set_updated_at
  before update on public.workspaces
  for each row execute function public.set_updated_at();

alter table public.workspaces enable row level security;

create policy "workspaces_select_member"
  on public.workspaces for select
  to authenticated
  using (public.is_workspace_member(id));

create policy "workspaces_insert_own"
  on public.workspaces for insert
  to authenticated
  with check (owner_id = auth.uid());

create policy "workspaces_update_admin"
  on public.workspaces for update
  to authenticated
  using (public.has_workspace_role(id, array['owner', 'admin']::public.membership_role[]))
  with check (public.has_workspace_role(id, array['owner', 'admin']::public.membership_role[]));

create policy "workspaces_delete_owner"
  on public.workspaces for delete
  to authenticated
  using (public.has_workspace_role(id, array['owner']::public.membership_role[]));

-- ----------------------------------------------------------------------------
-- memberships — who is in a workspace and with what role
-- ----------------------------------------------------------------------------

create table public.memberships (
  id           uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  user_id      uuid not null references auth.users (id) on delete cascade,
  role         public.membership_role not null default 'member',
  status       public.membership_status not null default 'active',
  joined_at    timestamptz not null default now(),
  unique (workspace_id, user_id)
);

create index memberships_user_id_idx on public.memberships (user_id);
create index memberships_workspace_id_idx on public.memberships (workspace_id);

alter table public.memberships enable row level security;

-- Members can see who else is in the workspace.
create policy "memberships_select_member"
  on public.memberships for select
  to authenticated
  using (public.is_workspace_member(workspace_id));

-- Role changes / removing members: owners/admins only.
-- Leaving is handled by leave_workspace() below, so this policy never reads
-- `memberships` from inside its own policy (that causes infinite recursion).
create policy "memberships_update_admin"
  on public.memberships for update
  to authenticated
  using (public.has_workspace_role(workspace_id, array['owner', 'admin']::public.membership_role[]))
  with check (public.has_workspace_role(workspace_id, array['owner', 'admin']::public.membership_role[]));

create policy "memberships_delete_admin"
  on public.memberships for delete
  to authenticated
  using (public.has_workspace_role(workspace_id, array['owner', 'admin']::public.membership_role[]));

-- NOTE: there is deliberately NO INSERT policy on memberships.
-- Rows are created only by:
--   * handle_new_workspace() trigger (owner), SECURITY DEFINER
--   * accept_invite() RPC, SECURITY DEFINER
-- This closes the "add myself to any workspace" hole.

-- ----------------------------------------------------------------------------
-- On workspace create: add the creator as owner membership automatically.
-- SECURITY DEFINER because there is no INSERT policy on memberships.
-- ----------------------------------------------------------------------------

create or replace function public.handle_new_workspace()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.memberships (workspace_id, user_id, role, status)
  values (new.id, new.owner_id, 'owner', 'active')
  on conflict (workspace_id, user_id) do nothing;
  return new;
end;
$$;

create trigger on_workspace_created
  after insert on public.workspaces
  for each row execute function public.handle_new_workspace();

-- ----------------------------------------------------------------------------
-- leave_workspace(workspace_id) — a member removes themselves.
-- Owners cannot leave; they must transfer ownership or delete the workspace.
-- ----------------------------------------------------------------------------

create or replace function public.leave_workspace(p_workspace_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role public.membership_role;
begin
  if auth.uid() is null then
    raise exception 'not_authenticated';
  end if;

  select role into v_role
  from public.memberships
  where workspace_id = p_workspace_id
    and user_id = auth.uid()
    and status = 'active';

  if not found then
    raise exception 'not_a_member';
  end if;

  if v_role = 'owner' then
    raise exception 'owner_must_transfer_or_delete_workspace';
  end if;

  delete from public.memberships
  where workspace_id = p_workspace_id
    and user_id = auth.uid();
end;
$$;

revoke all on function public.leave_workspace(uuid) from public, anon;
grant execute on function public.leave_workspace(uuid) to authenticated, service_role;

-- ----------------------------------------------------------------------------
-- invites — email invites for TEAM workspaces only.
-- The link carries a raw token; the DB stores only its SHA-256 hash.
-- ----------------------------------------------------------------------------

create table public.invites (
  id           uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  email        text not null,
  role         public.membership_role not null default 'member'
               check (role in ('admin', 'member', 'guest')),   -- never 'owner'
  token_hash   text not null unique,                          -- encode(sha256(convert_to(raw_token,'UTF8')),'hex')
  expires_at   timestamptz not null,
  accepted_at  timestamptz,
  accepted_by  uuid references auth.users (id),
  created_by   uuid not null default auth.uid() references auth.users (id),
  created_at   timestamptz not null default now()
);

create index invites_workspace_id_idx on public.invites (workspace_id);
create index invites_email_idx on public.invites (lower(email));

alter table public.invites enable row level security;

create policy "invites_select_admin"
  on public.invites for select
  to authenticated
  using (
    public.has_workspace_role(workspace_id, array['owner', 'admin']::public.membership_role[])
  );

create policy "invites_insert_admin"
  on public.invites for insert
  to authenticated
  with check (
    public.has_workspace_role(workspace_id, array['owner', 'admin']::public.membership_role[])
    -- personal workspaces have no invites (BACKEND_WIRING.md §5)
    and exists (
      select 1 from public.workspaces w
      where w.id = workspace_id and w.kind = 'team' and w.deleted_at is null
    )
  );

create policy "invites_update_admin"
  on public.invites for update
  to authenticated
  using (public.has_workspace_role(workspace_id, array['owner', 'admin']::public.membership_role[]))
  with check (public.has_workspace_role(workspace_id, array['owner', 'admin']::public.membership_role[]));

create policy "invites_delete_admin"
  on public.invites for delete
  to authenticated
  using (public.has_workspace_role(workspace_id, array['owner', 'admin']::public.membership_role[]));

-- ----------------------------------------------------------------------------
-- accept_invite(token) — the only way a non-member joins a workspace.
-- Client sends the raw token from the invite link; we hash and match it.
-- Returns the workspace_id on success, raises on any failure.
-- ----------------------------------------------------------------------------

create or replace function public.accept_invite(p_token text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_invite public.invites;
  v_user   uuid := auth.uid();
  v_email  text;
begin
  if v_user is null then
    raise exception 'not_authenticated';
  end if;

  select * into v_invite
  from public.invites
  where token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex')
    and accepted_at is null
    and expires_at > now()
  for update;

  if not found then
    raise exception 'invite_invalid_or_expired';
  end if;

  select email into v_email from auth.users where id = v_user;
  if lower(coalesce(v_email, '')) <> lower(v_invite.email) then
    raise exception 'invite_email_mismatch';
  end if;

  -- Refuse invites for soft-deleted workspaces.
  if not exists (
    select 1 from public.workspaces
    where id = v_invite.workspace_id and deleted_at is null
  ) then
    raise exception 'workspace_not_available';
  end if;

  insert into public.memberships (workspace_id, user_id, role, status)
  values (v_invite.workspace_id, v_user, v_invite.role, 'active')
  on conflict (workspace_id, user_id)
    do update set status = 'active', role = excluded.role;

  update public.invites
  set accepted_at = now(), accepted_by = v_user
  where id = v_invite.id;

  return v_invite.workspace_id;
end;
$$;

revoke all on function public.accept_invite(text) from public, anon;
grant execute on function public.accept_invite(text) to authenticated, service_role;

-- ----------------------------------------------------------------------------
-- connections — approved links between workspaces for cross-workspace rules
-- (rules themselves come in a later phase; the table is part of Milestone 1)
-- ----------------------------------------------------------------------------

create table public.connections (
  id                  uuid primary key default gen_random_uuid(),
  source_workspace_id uuid not null references public.workspaces (id) on delete cascade,
  target_workspace_id uuid not null references public.workspaces (id) on delete cascade,
  status              text not null default 'pending'
                      check (status in ('pending', 'active', 'rejected', 'removed')),
  created_by          uuid not null default auth.uid() references auth.users (id),
  approved_by         uuid references auth.users (id),
  created_at          timestamptz not null default now(),
  unique (source_workspace_id, target_workspace_id),
  check (source_workspace_id <> target_workspace_id)
);

create index connections_source_idx on public.connections (source_workspace_id);
create index connections_target_idx on public.connections (target_workspace_id);

alter table public.connections enable row level security;

-- Visible only to people who are members of BOTH connected workspaces.
create policy "connections_select_both_members"
  on public.connections for select
  to authenticated
  using (
    public.is_workspace_member(source_workspace_id)
    and public.is_workspace_member(target_workspace_id)
  );

create policy "connections_insert_admin_source"
  on public.connections for insert
  to authenticated
  with check (
    public.has_workspace_role(source_workspace_id, array['owner', 'admin']::public.membership_role[])
  );

-- The target workspace decides whether to approve / reject / remove.
create policy "connections_update_admin_target"
  on public.connections for update
  to authenticated
  using (public.has_workspace_role(target_workspace_id, array['owner', 'admin']::public.membership_role[]))
  with check (public.has_workspace_role(target_workspace_id, array['owner', 'admin']::public.membership_role[]));

create policy "connections_delete_admin_source"
  on public.connections for delete
  to authenticated
  using (public.has_workspace_role(source_workspace_id, array['owner', 'admin']::public.membership_role[]));

-- ----------------------------------------------------------------------------
-- profiles: teammates can see each other (name, avatar) — adds to 0002 policy.
-- Multiple SELECT policies are OR-ed, so this only widens the own-row policy.
-- ----------------------------------------------------------------------------

create policy "profiles_select_teammates"
  on public.profiles for select
  to authenticated
  using (public.shares_workspace(id));

-- ----------------------------------------------------------------------------
-- Grants (explicit so the schema is self-contained)
-- ----------------------------------------------------------------------------

grant select, insert, update, delete on public.workspaces to authenticated, service_role;
grant select, insert, update, delete on public.memberships to authenticated, service_role;
grant select, insert, update, delete on public.invites to authenticated, service_role;
grant select, insert, update, delete on public.connections to authenticated, service_role;

revoke all on public.workspaces from anon;
revoke all on public.memberships from anon;
revoke all on public.invites from anon;
revoke all on public.connections from anon;
