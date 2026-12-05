-- ============================================================================
-- Tickit — 0002 Auth
-- Phase 1b of 3. Apply AFTER 0001.
--
-- Supabase Auth owns: sign-up, sign-in, forgot-password emails, OAuth
-- (Google/Apple), refresh tokens and sessions. This migration adds only the
-- tables the app owns:
--   profiles            one row per auth.users row (name, avatar, timezone)
--   user_preferences    theme, privacy, focus, notification settings
--   devices             push notification tokens
--
-- On signup, inserting into auth.users fires on_auth_user_created, which
-- creates the profile + preferences rows automatically.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- profiles — public-facing identity. Passwords/tokens never live here.
-- ----------------------------------------------------------------------------

create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  name        text check (char_length(name) <= 80),
  email       text not null,              -- display copy of auth.users.email
  avatar_url  text,
  time_zone   text not null default 'UTC',
  locale      text not null default 'en',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  deleted_at  timestamptz                 -- soft delete; account deletion is delayed (BACKEND_WIRING.md §16)
);

comment on table public.profiles is
  'Identity for each auth user. Email mirrors auth.users.email for display only.';

create index profiles_email_idx on public.profiles (lower(email));

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

alter table public.profiles enable row level security;

create policy "profiles_select_own"
  on public.profiles for select
  to authenticated
  using (id = auth.uid());

create policy "profiles_insert_own"
  on public.profiles for insert
  to authenticated
  with check (id = auth.uid());

create policy "profiles_update_own"
  on public.profiles for update
  to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- Teammate-visibility SELECT policy is added in 0003 (needs memberships).

-- ----------------------------------------------------------------------------
-- user_preferences — one row per user, mirrors GET/PATCH /me/preferences
-- ----------------------------------------------------------------------------

create table public.user_preferences (
  user_id                uuid primary key references auth.users (id) on delete cascade,
  theme                  text not null default 'system'
                           check (theme in ('system', 'light', 'dark')),
  push_enabled           boolean not null default true,
  quiet_hours            jsonb,                    -- e.g. {"start": "22:00", "end": "07:00"}
  analytics_consent      boolean not null default false,
  offline_sync_enabled   boolean not null default true,
  focus_cadence_minutes  int not null default 50
                           check (focus_cadence_minutes in (25, 45, 50)), -- 25m Classic / 45m Deep / 50m Flow
  updated_at             timestamptz not null default now()
);

create trigger user_preferences_set_updated_at
  before update on public.user_preferences
  for each row execute function public.set_updated_at();

alter table public.user_preferences enable row level security;

create policy "preferences_select_own"
  on public.user_preferences for select
  to authenticated
  using (user_id = auth.uid());

create policy "preferences_insert_own"
  on public.user_preferences for insert
  to authenticated
  with check (user_id = auth.uid());

create policy "preferences_update_own"
  on public.user_preferences for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- ----------------------------------------------------------------------------
-- devices — push tokens for notifications (POST /devices)
-- ----------------------------------------------------------------------------

create table public.devices (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users (id) on delete cascade,
  push_token   text not null,
  platform     text not null check (platform in ('ios', 'android', 'web')),
  device_name  text,
  last_seen_at timestamptz not null default now(),
  created_at   timestamptz not null default now(),
  unique (user_id, push_token)
);

create index devices_user_id_idx on public.devices (user_id);

alter table public.devices enable row level security;

create policy "devices_select_own"
  on public.devices for select
  to authenticated
  using (user_id = auth.uid());

create policy "devices_insert_own"
  on public.devices for insert
  to authenticated
  with check (user_id = auth.uid());

create policy "devices_update_own"
  on public.devices for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy "devices_delete_own"
  on public.devices for delete
  to authenticated
  using (user_id = auth.uid());

-- ----------------------------------------------------------------------------
-- Signup trigger — create profile + preferences when an auth user is created.
-- Workspace creation is NOT automatic: the app asks solo/team on the
-- Workspace Setup screen (tickit/design.md §3).
-- ----------------------------------------------------------------------------

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, name)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(
      new.raw_user_meta_data ->> 'name',
      new.raw_user_meta_data ->> 'full_name',
      new.raw_user_meta_data ->> 'display_name'
    )
  )
  on conflict (id) do nothing;

  insert into public.user_preferences (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Keep the display email in sync when the auth email changes.
create or replace function public.handle_user_email_updated()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.profiles
  set email = coalesce(new.email, '')
  where id = new.id;
  return new;
end;
$$;

create trigger on_auth_user_email_updated
  after update of email on auth.users
  for each row execute function public.handle_user_email_updated();

-- ----------------------------------------------------------------------------
-- Grants: RLS decides which ROWS; grants decide which OPERATIONS the role may
-- attempt at all. Public tables in Supabase usually have these by default,
-- but we set them explicitly so the schema is self-contained.
-- ----------------------------------------------------------------------------

grant select, insert, update, delete on public.profiles to authenticated, service_role;
grant select, insert, update, delete on public.user_preferences to authenticated, service_role;
grant select, insert, update, delete on public.devices to authenticated, service_role;

revoke all on public.profiles from anon;
revoke all on public.user_preferences from anon;
revoke all on public.devices from anon;
