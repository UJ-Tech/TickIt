-- ============================================================================
-- Tickit — 0008 Communication (channels, channel_members, messages, notifications)
-- Apply AFTER 20261206000007_sync_and_audit.sql.
-- Note: `public.devices` already exists from 20261205000002_auth.sql.
-- ============================================================================

-- 1. channels
create table public.channels (
  id           uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  name         text not null check (char_length(trim(name)) between 1 and 80),
  kind         text not null default 'topic' check (kind in ('topic', 'dm', 'announcement')),
  description  text check (description is null or char_length(description) <= 500),
  created_by   uuid not null default auth.uid() references auth.users (id),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  deleted_at   timestamptz,
  unique (id, workspace_id)
);

create index channels_workspace_idx on public.channels (workspace_id, created_at asc) where deleted_at is null;
create trigger channels_set_updated_at before update on public.channels for each row execute function public.set_updated_at();
create trigger channels_guard_immutable before update on public.channels for each row execute function public.guard_core_work_immutable();

alter table public.channels enable row level security;

create policy "channels_select_member" on public.channels for select to authenticated
  using (public.is_workspace_member(workspace_id) and deleted_at is null);
create policy "channels_insert_writer" on public.channels for insert to authenticated
  with check (public.has_workspace_role(workspace_id, array['owner', 'admin', 'member']::public.membership_role[]) and created_by = auth.uid());
create policy "channels_update_writer" on public.channels for update to authenticated
  using (public.has_workspace_role(workspace_id, array['owner', 'admin', 'member']::public.membership_role[]) and deleted_at is null)
  with check (public.has_workspace_role(workspace_id, array['owner', 'admin', 'member']::public.membership_role[]));

-- 2. messages (one-level threaded replies inside a channel)
create table public.messages (
  id                uuid primary key default gen_random_uuid(),
  workspace_id      uuid not null references public.workspaces (id) on delete cascade,
  channel_id        uuid not null,
  user_id           uuid not null default auth.uid() references auth.users (id) on delete cascade,
  parent_message_id uuid,
  body              text not null check (char_length(trim(body)) between 1 and 4000),
  linked_task_id    uuid,
  linked_note_id    uuid,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  deleted_at        timestamptz,
  unique (id, channel_id, workspace_id),
  foreign key (channel_id, workspace_id) references public.channels (id, workspace_id) on delete cascade,
  foreign key (parent_message_id, channel_id, workspace_id) references public.messages (id, channel_id, workspace_id) on delete cascade,
  foreign key (linked_task_id, workspace_id) references public.tasks (id, workspace_id) on delete set null,
  foreign key (linked_note_id, workspace_id) references public.notes (id, workspace_id) on delete set null
);

create index messages_channel_created_idx on public.messages (channel_id, created_at asc) where deleted_at is null;
create trigger messages_set_updated_at before update on public.messages for each row execute function public.set_updated_at();

alter table public.messages enable row level security;

create policy "messages_select_member" on public.messages for select to authenticated
  using (public.is_workspace_member(workspace_id) and deleted_at is null);
create policy "messages_insert_writer" on public.messages for insert to authenticated
  with check (public.has_workspace_role(workspace_id, array['owner', 'admin', 'member']::public.membership_role[]) and user_id = auth.uid());
create policy "messages_update_author" on public.messages for update to authenticated
  using (public.is_workspace_member(workspace_id) and user_id = auth.uid() and deleted_at is null)
  with check (public.is_workspace_member(workspace_id) and user_id = auth.uid());

-- 3. notifications (user-scoped inbox with deep-link metadata)
create table public.notifications (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users (id) on delete cascade,
  workspace_id uuid references public.workspaces (id) on delete cascade,
  kind         text not null check (kind in ('assignment', 'approval', 'mention', 'conflict', 'rule')),
  title        text not null check (char_length(trim(title)) between 1 and 200),
  body         text not null default '',
  target_route text,
  target_id    uuid,
  read_at      timestamptz,
  created_at   timestamptz not null default now()
);

create index notifications_user_unread_idx on public.notifications (user_id, read_at, created_at desc);

alter table public.notifications enable row level security;

create policy "notifications_select_own" on public.notifications for select to authenticated
  using (user_id = auth.uid());
create policy "notifications_update_own" on public.notifications for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

grant select, insert, update on public.channels, public.messages to authenticated, service_role;
grant select, update on public.notifications to authenticated, service_role;
grant insert on public.notifications to service_role;
revoke all on public.channels, public.messages, public.notifications from anon;
