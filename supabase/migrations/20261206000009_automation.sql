-- ============================================================================
-- Tickit — 0009 Automation (rules, rule_runs)
-- Apply AFTER 20261206000008_communication.sql.
-- ============================================================================

create table public.rules (
  id                  uuid primary key default gen_random_uuid(),
  workspace_id        uuid not null references public.workspaces (id) on delete cascade,
  target_workspace_id uuid references public.workspaces (id) on delete set null,
  name                text not null check (char_length(trim(name)) between 1 and 120),
  trigger_event       text not null check (trigger_event in ('task.completed', 'task.approved', 'note.approved', 'approval.approved')),
  action_type         text not null check (action_type in ('create_task', 'send_notification')),
  action_config       jsonb not null default '{}'::jsonb,
  status              text not null default 'active' check (status in ('active', 'paused')),
  created_by          uuid not null default auth.uid() references auth.users (id),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  deleted_at          timestamptz
);

create index rules_workspace_status_idx on public.rules (workspace_id, status) where deleted_at is null;
create trigger rules_set_updated_at before update on public.rules for each row execute function public.set_updated_at();
create trigger rules_guard_immutable before update on public.rules for each row execute function public.guard_core_work_immutable();

alter table public.rules enable row level security;

create policy "rules_select_member" on public.rules for select to authenticated
  using (public.is_workspace_member(workspace_id) and deleted_at is null);
create policy "rules_insert_admin" on public.rules for insert to authenticated
  with check (
    public.has_workspace_role(workspace_id, array['owner', 'admin']::public.membership_role[])
    and created_by = auth.uid()
    and (
      target_workspace_id is null
      or target_workspace_id = workspace_id
      or exists (
        select 1 from public.connections c
        where c.status = 'active'
          and (
            (c.source_workspace_id = workspace_id and c.target_workspace_id = rules.target_workspace_id)
            or (c.target_workspace_id = workspace_id and c.source_workspace_id = rules.target_workspace_id)
          )
      )
    )
  );
create policy "rules_update_admin" on public.rules for update to authenticated
  using (public.has_workspace_role(workspace_id, array['owner', 'admin']::public.membership_role[]) and deleted_at is null)
  with check (public.has_workspace_role(workspace_id, array['owner', 'admin']::public.membership_role[]));

create table public.rule_runs (
  id              uuid primary key default gen_random_uuid(),
  rule_id         uuid not null references public.rules (id) on delete cascade,
  workspace_id    uuid not null references public.workspaces (id) on delete cascade,
  status          text not null check (status in ('succeeded', 'skipped', 'failed', 'dry_run')),
  idempotency_key text,
  summary         text not null default '',
  metadata        jsonb not null default '{}'::jsonb,
  created_by      uuid not null default auth.uid() references auth.users (id),
  created_at      timestamptz not null default now(),
  unique (rule_id, idempotency_key)
);

create index rule_runs_rule_created_idx on public.rule_runs (rule_id, created_at desc);

alter table public.rule_runs enable row level security;

create policy "rule_runs_select_member" on public.rule_runs for select to authenticated
  using (public.is_workspace_member(workspace_id));
create policy "rule_runs_insert_member" on public.rule_runs for insert to authenticated
  with check (public.is_workspace_member(workspace_id) and created_by = auth.uid());

grant select, insert, update on public.rules to authenticated, service_role;
grant select, insert on public.rule_runs to authenticated, service_role;
revoke all on public.rules, public.rule_runs from anon;
