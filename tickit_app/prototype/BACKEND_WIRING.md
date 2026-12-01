# Tickit — Backend Wiring Guide

The prototype in this folder is the front end. This guide describes the backend that should sit behind it, and how to connect the two without rewriting the screens.

The backend can be built in any language. What matters is the contract: JSON over HTTPS, one workspace boundary on every record, and an offline-first sync protocol. The examples below use `/v1` routes and simple JSON.

---

## 1. The one-minute version

Build these five things first:

1. **Identity** — users, sessions, sign-in providers.
2. **Workspaces** — personal and team spaces, memberships, roles, invites.
3. **Work objects** — tasks, notes, boards, approvals, focus sessions.
4. **A sync service** — local changes go up, server changes come down, conflicts are recorded.
5. **Workers** — rules, notifications, exports, file scanning.

Then add chat, search, files, and audit. Do not start with microservices. A single API service, one Postgres database, one background worker, and object storage will carry the product a long way.

```text
┌──────────────────────────────────────────────┐
│  Client (the Tickit UI)                      │
│  screens + local database + outbox + cache   │
└──────────────────────┬───────────────────────┘
                       │ HTTPS JSON / WebSocket
┌──────────────────────▼───────────────────────┐
│  API service                                 │
│  auth · workspaces · tasks · notes · boards  │
│  approvals · focus · chat · search · files   │
│  sync push/pull · conflicts · audit          │
└───────────┬──────────────────┬───────────────┘
            │                  │
┌───────────▼───────┐  ┌───────▼───────────────┐
│ Postgres          │  │ Queue + workers       │
│ source of truth   │  │ rules · notifications │
│ versions · audit  │  │ exports · scans       │
└───────────────────┘  └───────┬───────────────┘
                               │
                       ┌───────▼───────────────┐
                       │ Object storage        │
                       │ attachments · exports │
                       └───────────────────────┘
```

---

## 2. How the prototype maps to the real app

The prototype has two kinds of screens:

- **Original layouts** — Sign In, Workspace Setup, Today, Timeline, Tray, Boards, Task Focus, Me. They are injected from the original `code.html` files through `frames-data.js`.
- **Added flows** — Splash, Quick Add, Workspace Switcher, Notifications, Note Editor, Channels & Threads, Rules, Rule Setup, Settings, Conflict Review, Search.

For production:

1. Rebuild each screen as a real component in the app framework.
2. Keep the same layout and tokens.
3. Replace toast-only handlers with store actions.
4. Let the store write to the local database and outbox.
5. Let a sync loop talk to this backend.

Do **not** ship the iframe technique. It is only there to preserve the original layouts exactly during review. The backend contract does not depend on it.

---

## 3. API conventions

Use these rules everywhere. They remove a lot of small bugs.

| Rule | Value |
| --- | --- |
| Base path | `/v1` |
| Content type | `application/json` |
| IDs | UUIDv7 or ULID strings |
| Time | UTC ISO 8601, for example `2026-12-01T09:30:00Z` |
| Date-only | `YYYY-MM-DD` in the person's time zone |
| Version | Integer `version` on every editable record |
| Deletes | Soft delete with `deletedAt`, then tombstone in sync |
| Pagination | Cursor-based: `?cursor=...&limit=...` |
| Idempotency | `Idempotency-Key` header on writes that can retry |
| Auth | `Authorization: Bearer <access-token>` |
| Request ID | `X-Request-Id` returned on every response |
| Errors | Stable error envelope, shown below |

### Error envelope

```json
{
  "error": {
    "code": "task_not_found",
    "message": "That task is not available in this workspace.",
    "details": {},
    "requestId": "req_01J..."
  }
}
```

Common codes: `unauthorized`, `forbidden`, `not_found`, `validation_failed`, `version_conflict`, `rate_limited`, `rule_guardrail_failed`, `file_scan_pending`.

### HTTP status map

| Status | Meaning in the UI |
| --- | --- |
| 400 | Bad input. Show field messages. |
| 401 | Access token expired. Refresh, then retry once. |
| 403 | Not allowed in this workspace. Calm explanation, no data leak. |
| 404 | Item was deleted or is not visible. Remove it from the local view. |
| 409 | Version conflict. Open Conflict Review or retry with the latest copy. |
| 422 | Validation failed. Keep the form open. |
| 429 | Slow down. Retry after `Retry-After`. |
| 500 | Retry with backoff. Show “saved locally, will retry.” |

---

## 4. Auth and sessions

### Endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| `POST` | `/auth/register` | Create an account with email and password |
| `POST` | `/auth/login` | Email and password sign-in |
| `POST` | `/auth/oauth/:provider` | Exchange Google/Apple authorization code |
| `POST` | `/auth/refresh` | Rotate the refresh token |
| `POST` | `/auth/logout` | Revoke this device session |
| `GET` | `/me` | Current person and workspace memberships |
| `PATCH` | `/me` | Name, avatar, time zone, locale |
| `GET` | `/me/preferences` | Notification, privacy, focus, and theme settings |
| `PATCH` | `/me/preferences` | Save preferences |
| `GET` | `/me/stats` | Streak, focus minutes, completion stats |
| `GET` | `/me/goals` | Daily and weekly goals |
| `POST` | `/devices` | Register a push token |
| `DELETE` | `/devices/:id` | Remove a push token |

### Token model

- **Access token:** signed JWT, 10–15 minutes, contains user id and session id. No workspace role in the token; roles change.
- **Refresh token:** opaque, 30–60 days, hashed at rest, rotated on every refresh.
- **Sessions table:** device name, platform, created, last seen, revoked.
- **Revocation:** logout, password change, or “sign out everywhere” revokes the session family.
- **Password hashing:** Argon2id.
- **OAuth:** Authorization Code with PKCE. Never accept a provider token without verifying it.

### Sign-in response

```json
{
  "accessToken": "eyJ...",
  "refreshToken": "rt_...",
  "expiresIn": 900,
  "user": {
    "id": "usr_01J...",
    "name": "Sarah Jenkins",
    "email": "courtney@studio.com",
    "avatarUrl": "https://...",
    "timeZone": "Asia/Kolkata"
  },
  "workspaces": [
    { "id": "wsp_personal", "name": "Personal", "kind": "personal", "role": "owner" },
    { "id": "wsp_design", "name": "Design Core", "kind": "team", "role": "admin" }
  ]
}
```

### Prototype mapping

- Sign In buttons → `/auth/login` or `/auth/oauth/:provider`.
- Workspace Setup completion → `/workspaces` and `/me/preferences`.
- Settings toggles → `/me/preferences`.
- Log out → `/auth/logout`, then clear local tokens.

---

## 5. Workspaces, members, and permissions

A **workspace** is the hard boundary. Every task, note, board, message, rule, file, and audit row carries a `workspaceId`. If a row does not belong to a workspace the person can access, the API must behave as if it does not exist.

### Workspace endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/workspaces` | Workspaces the person belongs to |
| `POST` | `/workspaces` | Create a personal or team workspace |
| `GET` | `/workspaces/:id` | Workspace details |
| `PATCH` | `/workspaces/:id` | Rename, icon, settings |
| `DELETE` | `/workspaces/:id` | Owner only, with confirmation |
| `GET` | `/workspaces/:id/members` | Members and roles |
| `POST` | `/workspaces/:id/invites` | Invite by email or link |
| `POST` | `/invites/:token/accept` | Accept an invitation |
| `PATCH` | `/workspaces/:id/members/:userId` | Change role |
| `DELETE` | `/workspaces/:id/members/:userId` | Remove a member |
| `GET` | `/workspaces/:id/connections` | Connected workspaces for cross-workspace rules |

### Roles

| Action | Owner | Admin | Member | Guest |
| --- | --- | --- | --- | --- |
| Read shared content | Yes | Yes | Yes | Only shared with them |
| Create and edit own content | Yes | Yes | Yes | Limited |
| Manage members | Yes | Yes | No | No |
| Manage rules and automations | Yes | Yes | No | No |
| Manage workspace settings | Yes | Yes | No | No |
| Delete workspace | Yes | No | No | No |
| Billing | Yes | Optional | No | No |

Extra rules:

- A **personal** workspace has one member and no invites.
- A **guest** sees only explicitly shared items or assignments.
- A **cross-workspace rule** requires admin in both the source and target workspace.
- Private notes are visible only to their author and explicitly added people.
- Deleted or removed members lose access immediately; their local cache should purge on next sync.

### Enforcement

- Check permission in the API service for every request.
- If using Postgres, add row-level security as a second layer.
- Never rely on the client to hide data.
- Log permission denials without leaking the object's contents.

### Prototype mapping

- Workspace Switcher rows → `GET /workspaces` and the local selected workspace.
- Join workspace → invite token acceptance.
- Create space → `POST /workspaces`.
- Cross-workspace rules → `/workspaces/:id/connections` and admin checks.

---

## 6. Data model

Use one primary database. The exact column names can differ, but keep these concepts.

### Identity

- `users` — id, name, email, password_hash, avatar_url, time_zone, locale, created_at, deleted_at.
- `sessions` — id, user_id, refresh_token_hash, device_name, platform, created_at, last_seen_at, revoked_at.
- `oauth_accounts` — user_id, provider, provider_account_id.
- `devices` — id, user_id, push_token, platform, last_seen_at.

### Workspaces

- `workspaces` — id, name, kind (`personal` / `team`), owner_id, icon, settings_json, created_at.
- `memberships` — id, workspace_id, user_id, role, status, joined_at.
- `invites` — id, workspace_id, email, role, token_hash, expires_at, accepted_at.
- `connections` — id, source_workspace_id, target_workspace_id, status, created_by, approved_by.

### Work

- `boards` — id, workspace_id, name, kind, created_by.
- `board_columns` — id, board_id, name, position.
- `tasks` — id, workspace_id, board_id, column_id, title, description, status, priority, due_at, start_at, duration_minutes, assignee_id, created_by, source_type, source_id, version, created_at, updated_at, deleted_at.
- `task_collaborators` — task_id, user_id, role.
- `notes` — id, workspace_id, board_id, title, body, visibility, status, created_by, version, created_at, updated_at, deleted_at.
- `note_checklists` — id, note_id, text, checked, position, converted_task_id.
- `approvals` — id, note_id, from_workspace_id, to_workspace_id, status, requested_by, decided_by, comment, requested_at, decided_at.
- `focus_sessions` — id, user_id, workspace_id, task_id, planned_minutes, actual_minutes, state, started_at, ended_at.
- `files` — id, workspace_id, owner_id, name, mime_type, size, storage_key, checksum, scan_status, created_at.

### Conversation

- `channels` — id, workspace_id, name, private, created_by.
- `channel_members` — channel_id, user_id, last_read_at.
- `messages` — id, channel_id, parent_message_id, author_id, body, created_at, edited_at, deleted_at.
- `message_reactions` — message_id, user_id, emoji.

### Attention

- `notifications` — id, user_id, workspace_id, type, title, body, entity_type, entity_id, deep_link, read_at, created_at.
- `notification_preferences` — user_id, workspace_id, type, in_app, push, quiet_hours_json.

### Automation

- `rules` — id, workspace_id, target_workspace_id, name, trigger_type, trigger_config, action_type, action_config, field_mapping, enabled, created_by, version.
- `rule_runs` — id, rule_id, event_id, status, input_json, output_json, error, idempotency_key, started_at, finished_at.
- `events` — id, workspace_id, type, entity_type, entity_id, payload_json, created_at. This is the outbox for workers.

### Sync and audit

- `sync_changes` — id, workspace_id, entity_type, entity_id, operation, version, changed_fields_json, changed_at. Used for pull.
- `sync_operations` — id, workspace_id, device_id, client_mutation_id, entity_type, entity_id, operation, payload_json, base_version, result, created_at. Used for deduplication.
- `conflicts` — id, workspace_id, entity_type, entity_id, field_name, local_value_json, server_value_json, local_version, server_version, status, resolved_by, resolution, created_at, resolved_at.
- `audit_logs` — id, workspace_id, actor_id, action, entity_type, entity_id, before_json, after_json, request_id, ip, user_agent, created_at.
- `export_jobs` — id, user_id, status, format, file_id, created_at, completed_at.
- `deletion_jobs` — id, user_id, status, scheduled_for, completed_at.

Always store the `source` of a task or note. A task created by a rule must point back to the event and the originating note or approval. That link is what makes the cross-workspace story trustworthy.

### Example task

```json
{
  "id": "tsk_01J8Y...",
  "workspaceId": "wsp_design",
  "boardId": "brd_mobile",
  "columnId": "col_today",
  "title": "Draft high-fidelity mobile shells for Tickit",
  "description": "Cover the tray, focus, and conflict states.",
  "status": "today",
  "priority": "urgent",
  "dueAt": "2026-12-01T16:00:00Z",
  "startAt": "2026-12-01T11:00:00Z",
  "durationMinutes": 90,
  "assigneeId": "usr_sarah",
  "createdBy": "usr_marcus",
  "source": { "type": "tray", "id": "try_01J8Z..." },
  "version": 7,
  "updatedAt": "2026-12-01T09:42:00Z",
  "deletedAt": null
}
```

### Example rule

```json
{
  "id": "rul_01J8W...",
  "workspaceId": "wsp_client_a",
  "targetWorkspaceId": "wsp_ops_b",
  "name": "Client A approval → create Ops B follow-up",
  "trigger": { "type": "approval.approved", "noteId": "*" },
  "action": { "type": "task.create", "targetWorkspaceId": "wsp_ops_b" },
  "fieldMapping": {
    "title": "note.title",
    "dueAt": "note.dueAt",
    "priority": "note.priority",
    "sourceLink": "note.url"
  },
  "enabled": true,
  "version": 3
}
```

---

## 7. API surface

This is the complete first contract. Add routes only when a screen needs them.

### Today, timeline, tray

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/today?date=YYYY-MM-DD&workspaceId=...` | Aggregated day: date strip, alignment, summary cards, tasks, focus |
| `GET` | `/timeline?from=...&to=...&view=day` | Time blocks for day, week, or month |
| `PATCH` | `/tasks/:id/schedule` | Move or resize a block; start, duration, time zone |
| `GET` | `/tray?filter=all` | Incoming tasks, approvals, and requests |
| `POST` | `/tray/:id/accept` | Accept an incoming item into the person's plan |
| `POST` | `/tray/:id/ask` | Ask for details; creates a thread or message |
| `POST` | `/tray/:id/dismiss` | Only if the product explicitly allows dismissing; never hide silently |

`GET /today` can be a read model. It should still respect permissions. Cache it briefly, but invalidate when tasks, focus, or approvals change.

### Tasks

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/tasks` | Filter by workspace, date, status, assignee, board |
| `POST` | `/tasks` | Create, with `clientMutationId` |
| `GET` | `/tasks/:id` | Full detail, collaborators, source, activity |
| `PATCH` | `/tasks/:id` | Edit fields with `version` |
| `POST` | `/tasks/:id/complete` | Mark done and record completion |
| `POST` | `/tasks/:id/reopen` | Undo completion |
| `POST` | `/tasks/:id/convert-to-note` | Convert to a note |
| `POST` | `/tasks/:id/collaborators` | Add or remove collaborators |

### Boards and notes

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/boards/:id?view=kanban` | Columns, cards, note summaries |
| `POST` | `/boards` | Create a board |
| `PATCH` | `/boards/:id` | Rename or configure |
| `GET` | `/notes?workspaceId=...&boardId=...` | Notes list |
| `POST` | `/notes` | Create a note |
| `GET` | `/notes/:id` | Full note, checklist, approvals |
| `PATCH` | `/notes/:id` | Save note body and title |
| `POST` | `/notes/:id/checklist/:itemId/convert` | Convert a checklist item to a task |
| `POST` | `/notes/:id/approvals` | Send for review |
| `POST` | `/approvals/:id/approve` | Approve and publish |
| `POST` | `/approvals/:id/request-changes` | Return with a comment |

### Focus

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/focus/current` | Running session for this person |
| `POST` | `/focus/sessions` | Start a session for a task |
| `PATCH` | `/focus/sessions/:id` | Pause, resume, skip, extend, or finish |
| `GET` | `/focus/sessions?from=...&to=...` | History and stats |

### Chat

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/channels?workspaceId=...` | Channel list and unread counts |
| `GET` | `/channels/:id/messages?cursor=...` | Paginated channel history |
| `POST` | `/channels/:id/messages` | Send a message |
| `GET` | `/threads/:messageId` | Thread parent and replies |
| `POST` | `/threads/:messageId/replies` | Reply in a thread |
| `PATCH` | `/messages/:id` | Edit a message |
| `DELETE` | `/messages/:id` | Soft delete |
| `POST` | `/messages/:id/reactions` | Add a reaction |
| `POST` | `/channels/:id/read` | Update last-read marker |

### Notifications

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/notifications?unread=true&cursor=...` | Notification list |
| `PATCH` | `/notifications/:id` | Mark read or unread |
| `POST` | `/notifications/read-all` | Clear unread |
| `GET` | `/me/notification-preferences` | Per-type, per-workspace settings |
| `PATCH` | `/me/notification-preferences` | Save preferences |

### Rules

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/rules?workspaceId=...` | Rule list |
| `POST` | `/rules` | Create a rule |
| `GET` | `/rules/:id` | Rule detail and guardrails |
| `PATCH` | `/rules/:id` | Edit |
| `POST` | `/rules/:id/pause` | Pause future runs |
| `POST` | `/rules/:id/resume` | Resume |
| `POST` | `/rules/test` | Dry run against sample input |
| `GET` | `/rules/:id/runs?cursor=...` | Run history |
| `POST` | `/rule-runs/:id/undo` | Undo a recent action when possible |

### Sync

| Method | Path | Purpose |
| --- | --- | --- |
| `POST` | `/sync/push` | Send local mutations |
| `GET` | `/sync/pull?cursor=...&workspaceId=...` | Get changes since a cursor |
| `GET` | `/sync/conflicts` | Open conflicts for this device/person |
| `GET` | `/sync/conflicts/:id` | Full conflict detail |
| `POST` | `/sync/conflicts/:id/resolve` | Keep mine, keep theirs, or keep both |
| `POST` | `/sync/reset` | Force a full re-download after cursor expiry |

### Search, files, audit, account

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/search?q=...&types=task,note,person,message` | Permission-scoped search |
| `POST` | `/files/upload-url` | Get a pre-signed upload URL |
| `POST` | `/files/complete` | Confirm upload and start scanning |
| `GET` | `/files/:id/url` | Short-lived download URL |
| `DELETE` | `/files/:id` | Remove a file |
| `GET` | `/audit?workspaceId=...&cursor=...` | Workspace audit history |
| `POST` | `/me/export` | Start a personal export |
| `GET` | `/me/export/:id` | Export status and download |
| `DELETE` | `/me` | Schedule account deletion |
| `POST` | `/me/deletion/cancel` | Cancel within the recovery window |

---

## 8. Offline-first sync

This is the part that makes Tickit feel calm. Every write must work without the network.

### Local database

The client keeps an encrypted local database, for example SQLite on mobile or IndexedDB with encryption on web. Mirror the server tables needed for the screens, plus four local-only tables:

- `outbox` — local changes waiting to be sent.
- `sync_state` — pull cursor, last successful sync, workspace id.
- `conflicts` — conflicts returned by the server.
- `search_index` — local full-text index for offline search.

### Write path on the client

1. Validate the change.
2. In one local transaction, write the entity and add an outbox row.
3. Update the UI immediately.
4. Mark the status as “saved on this device.”
5. Kick the sync loop in the background. Do not block the tap.

### Push request

```json
{
  "deviceId": "dev_01J...",
  "workspaceId": "wsp_design",
  "mutations": [
    {
      "clientMutationId": "mut_01J...",
      "entityType": "task",
      "entityId": "tsk_01J...",
      "operation": "create",
      "baseVersion": 0,
      "payload": {
        "title": "Review cross-workspace recipe trigger",
        "status": "today",
        "priority": "important",
        "dueAt": "2026-12-01T16:00:00Z",
        "durationMinutes": 30
      }
    }
  ]
}
```

### Push response

```json
{
  "results": [
    {
      "clientMutationId": "mut_01J...",
      "status": "applied",
      "entityId": "tsk_01J...",
      "version": 1,
      "serverUpdatedAt": "2026-12-01T10:01:12Z"
    }
  ],
  "conflicts": []
}
```

A conflict result:

```json
{
  "clientMutationId": "mut_01J...",
  "status": "conflict",
  "entityId": "note_01J...",
  "conflictId": "cnf_01J...",
  "serverVersion": 8,
  "conflictFields": ["body"]
}
```

### Pull request

```text
GET /v1/sync/pull?workspaceId=wsp_design&cursor=eyJzZXEiOjE0Mn0
```

### Pull response

```json
{
  "cursor": "eyJzZXEiOjE1MH0",
  "hasMore": false,
  "changes": [
    {
      "entityType": "task",
      "entityId": "tsk_01J...",
      "operation": "upsert",
      "version": 2,
      "payload": { "title": "Review recipe trigger", "status": "done" },
      "changedAt": "2026-12-01T10:03:40Z"
    },
    {
      "entityType": "task",
      "entityId": "tsk_old",
      "operation": "delete",
      "version": 9,
      "changedAt": "2026-12-01T10:04:10Z"
    }
  ]
}
```

### Rules for a safe sync

1. **Deduplicate** with `clientMutationId`. A retry must return the original result, not create a second task.
2. **Check version** on every update. If `baseVersion` is behind and the changed fields overlap, create a conflict.
3. **Order mutations** by dependency. A new task must exist before a checklist item points to it. Send dependent mutations in the same batch or wait for the parent result.
4. **Use tombstones** for deletes. A deleted item must not come back on the next pull.
5. **Trust server time** for ordering. Keep the client time for display only.
6. **Retry with exponential backoff** and jitter: 1s, 2s, 4s, 8s, up to 1 minute while online.
7. **Expire cursors safely.** If the cursor is too old, return `full_resync_required` and let the client download a fresh snapshot.
8. **Purge removed workspaces** from the local cache when membership ends.
9. **Never block the UI** on a sync response.
10. **Show calm status**: saved on device, syncing, synced, needs attention. Do not show raw network errors.

### When to sync

- On app start and foreground.
- After each local write, debounced by 300–800 ms.
- When connectivity returns.
- On a slow timer while the app is open, for example every 30 seconds.
- On push notification or realtime event.
- On manual pull-to-refresh.

---

## 9. Conflict handling

A conflict is a normal outcome of offline work, not a failure. The server owns the canonical version, but it must preserve both sides until the person chooses.

### Conflict policy

| Field type | Default |
| --- | --- |
| Different fields changed | Merge automatically |
| Same `completed`, `read`, or `lastReadAt` field | Last server write wins, record an audit entry |
| Same title, note body, message body, or checklist text | Create a conflict for human review |
| Schedule overlap | Keep both blocks, show them as overlapping, ask later if needed |
| Deletes vs edits | Keep the edited copy as a conflict, do not hard-delete |
| Permission or workspace change | Reject stale mutation with `forbidden`; never merge across boundaries |

### Conflict record

```json
{
  "id": "cnf_01J...",
  "workspaceId": "wsp_design",
  "entityType": "note",
  "entityId": "note_01J...",
  "field": "body",
  "localValue": "Ship mobile shells by Friday and include the thread review notes.",
  "serverValue": "Ship mobile shells by Thursday and include the approval checklist.",
  "localVersion": 7,
  "serverVersion": 8,
  "status": "open",
  "createdAt": "2026-12-01T10:05:00Z"
}
```

### Resolution endpoint

```json
POST /v1/sync/conflicts/cnf_01J.../resolve
{
  "choice": "mine" | "theirs" | "both",
  "clientMutationId": "mut_01J..."
}
```

Behavior:

- `mine` — write the local value with a new version and close the conflict.
- `theirs` — discard the local value, keep the server value, close the conflict.
- `both` — keep the server copy as current and create a linked copy with the local value. Add a note such as “Recovered from this device.” Close the conflict.
- The result is idempotent: resolving twice returns the same state.
- Every resolution writes an audit entry and a sync change.

The prototype's Conflict Review screen shows exactly this choice: keep mine, keep theirs, or keep both as separate notes.

---

## 10. Rules and automations

Rules are the cross-workspace glue. They must be powerful, visible, and boring.

### Trigger types

- `approval.approved`
- `note.published`
- `task.created`
- `task.due_today`
- `task.completed`
- `tray.item_received`
- `schedule.changed`
- `message.mention`

### Action types

- `task.create`
- `task.update`
- `note.create`
- `notification.send`
- `message.post`
- `approval.request`
- `webhook.call` (only for trusted integrations)

### Execution model

1. The API writes the domain change and an `events` row in the same transaction.
2. A worker reads the event.
3. The worker finds enabled rules that match the trigger and conditions.
4. For each rule, it checks permissions and guardrails.
5. It performs the action in a transaction with a unique `(rule_id, event_id)` key.
6. It writes a `rule_runs` row and audit entries in both workspaces.
7. It emits a notification event.
8. On failure, retry with backoff and record the error. After the limit, mark the run failed and notify an admin.

### Guardrails

- Admin in both workspaces.
- Explicit field mapping. Do not copy arbitrary fields.
- No personal data leaves a personal workspace.
- No rule loops: track the event chain and block a rule from triggering itself, directly or through another rule.
- Maximum one cross-workspace hop per chain unless an admin explicitly allows more.
- Require approval before creating work in a workspace with `approvalRequired`.
- Dry-run before enabling.
- Pause must take effect on the next event, not the next deploy.
- Undo is best effort and always creates a new change, never a silent deletion.

### Rule run history

Show time, rule, trigger, source workspace, target workspace, result, and a link to the created item. Both workspaces should see the run, with names and fields filtered by permission.

---

## 11. Notifications

Notifications should feel like a calm assistant, not a slot machine.

1. A domain event creates an in-app notification row.
2. Preferences decide whether to send push, in-app, or nothing.
3. Deduplicate similar events within a short window.
4. Respect quiet hours and per-workspace mute.
5. Send push through FCM, APNs, or web push.
6. Deep-link to the exact object: task, note, approval, message, or conflict.
7. Mark read locally first, then sync.

Notification types:

- `task.assigned`
- `approval.requested`
- `approval.decided`
- `mention`
- `rule.run_failed`
- `conflict.created`
- `focus.reminder`
- `export.ready`

Never put sensitive note text in a push payload. Use a neutral title and a deep link.

---

## 12. Search

Start with Postgres full-text search. Move to a dedicated engine only when needed.

- Index tasks: title, description, tags, workspace, assignee.
- Index notes: title, body, workspace, author.
- Index messages: body, channel, author.
- Index people: name, handle, workspace membership.
- Always filter by workspace and permission **before** returning results.
- Return a small snippet and a deep link.
- Support type filters: `task`, `note`, `person`, `message`.
- Keep a local index for offline search.
- Rank exact title matches first, then recency, then body matches.
- Never index private notes for other members.

`GET /v1/search?q=sync&types=task,note&workspaceId=wsp_design&limit=20`

---

## 13. Files and attachments

1. Client asks for an upload URL with name, MIME type, size, and workspace.
2. Server checks permission and returns a pre-signed URL.
3. Client uploads directly to object storage.
4. Client calls `/files/complete`.
5. A worker scans the file. Until clean, show “scanning.”
6. Downloads use short-lived signed URLs.
7. Deleting a file removes the object after the retention window.
8. Never serve user uploads from the API origin.
9. Limit file size and allowed types. Strip dangerous metadata where possible.

---

## 14. Realtime

Use WebSocket for live updates, with SSE or polling as a fallback.

- Authenticate with a short-lived ticket, not the long-lived access token in a query string.
- Join rooms: `user:{id}` and `workspace:{id}`.
- Events: `task.updated`, `note.updated`, `approval.updated`, `message.created`, `notification.created`, `rule.run`, `conflict.created`.
- Include entity id and version. The client can ignore events it already has.
- Reconnect with a resume cursor.
- Do not use realtime as the source of truth. It is a hint to pull.

---

## 15. Audit and observability

Audit is a product feature, especially for cross-workspace rules.

Log at least:

- Actor, workspace, action, entity type, entity id.
- Before and after values where safe.
- Request id, IP, user agent.
- Rule id and run id when the action came from automation.
- Conflict resolution choice.
- Permission or guardrail denials.

Do not log secrets, tokens, passwords, or full note bodies in general application logs. Keep audit data access-controlled and retention-limited.

Operational basics:

- Structured JSON logs with request ids.
- Health and readiness endpoints.
- Metrics: request rate, error rate, p95 latency, sync batch size, conflict rate, rule failures, push failures.
- Traces across API, worker, and database.
- Backups and a tested restore.
- Rate limits per user, device, IP, and workspace.
- Alert on failed rule runs, queue depth, and sync error spikes.

---

## 16. Security and privacy checklist

- HTTPS everywhere, HSTS.
- CSP, CORS allowlist, secure cookies only if using cookies.
- Access tokens short-lived; refresh tokens rotated and hashed.
- Passwords hashed with Argon2id.
- OAuth with PKCE.
- Encrypt local databases with the OS keychain/keystore.
- Signed URLs for files; scan uploads.
- Row-level authorization and server-side permission checks.
- Rate limit auth endpoints and sync push.
- Validation on every write; reject unknown fields.
- Export and delete jobs with a 30-day recovery window.
- Consent history for analytics and notifications.
- Data retention policy per workspace.
- No personal data in push notifications.
- A documented breach-response path.

---

## 17. Wiring the prototype to the API

Create three small layers beside the prototype code. They will also be useful in the production app.

### `config.js`

```js
window.TICKIT_CONFIG = {
  apiBase: 'http://localhost:8080/v1',
  realtimeUrl: 'ws://localhost:8080/v1/realtime',
  appVersion: '0.1.0'
};
```

### `api.js`

```js
const API_BASE = window.TICKIT_CONFIG?.apiBase || 'http://localhost:8080/v1';

async function api(path, options = {}) {
  const token = await window.TickitAuth.getAccessToken(); // secure storage in production
  const response = await fetch(API_BASE + path, {
    method: options.method || 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.idempotencyKey ? { 'Idempotency-Key': options.idempotencyKey } : {})
    },
    body: options.body ? JSON.stringify(options.body) : undefined
  });

  if (response.status === 401 && !options.retried) {
    await window.TickitAuth.refresh();
    return api(path, { ...options, retried: true });
  }

  if (!response.ok) {
    const payload = await response.json().catch(() => ({}));
    throw Object.assign(new Error(payload.error?.message || 'Request failed'), {
      status: response.status,
      code: payload.error?.code,
      details: payload.error?.details
    });
  }

  return response.status === 204 ? null : response.json();
}
```

### `store.js` (conceptual)

```js
async function addTask(input) {
  const task = await localDb.tasks.insert({
    ...input,
    id: crypto.randomUUID(),
    status: 'today',
    version: 0,
    syncState: 'pending'
  });

  await localDb.outbox.add({
    clientMutationId: crypto.randomUUID(),
    entityType: 'task',
    entityId: task.id,
    operation: 'create',
    baseVersion: 0,
    payload: input
  });

  renderToday(task);
  window.TickitSync.kick();
  showToast('Saved on device • will sync');
  return task;
}
```

### What to replace, screen by screen

| Prototype action | Real call |
| --- | --- |
| Sign in | `POST /auth/login` or `/auth/oauth/:provider` |
| Complete setup | `POST /workspaces`, `PATCH /me/preferences` |
| Add task | local insert + outbox → `POST /sync/push` |
| Accept tray item | `POST /tray/:id/accept` or a synced task update |
| Edit tray item | open Task Focus; save with `PATCH /tasks/:id` |
| Approve note | `POST /approvals/:id/approve` |
| Convert checklist item | `POST /notes/:id/checklist/:itemId/convert` |
| Start focus | `POST /focus/sessions` |
| Switch workspace | local selection + `GET /today` for that workspace |
| Search | local index first, then `GET /search` |
| Send message | `POST /channels/:id/messages` |
| Pause rule | `POST /rules/:id/pause` |
| Resolve conflict | `POST /sync/conflicts/:id/resolve` |
| Export data | `POST /me/export` |
| Log out | `POST /auth/logout`, clear tokens and local cache policy |

### Error behavior in the UI

- `401` → refresh silently. If it fails, go to Sign In.
- `403` → “You do not have access in this workspace.” Do not reveal the record.
- `409` → open the conflict flow or reload the latest copy.
- `422` → keep the form open and mark the field.
- Network error → keep the local change, show “saved on device,” retry later.
- `500` → retry with backoff; do not lose the outbox.

### Important prototype note

The iframe screens are static. Do not add API calls inside the original `code.html` files. Wire the parent `app.js` or, better, replace the iframe with real components and move the same handlers into the store. The backend does not care which UI technique is used.

---

## 18. Suggested build order

### Milestone 1 — Foundations

- Project setup, environments, migrations.
- Users, sessions, refresh tokens, OAuth.
- Workspaces, memberships, roles, invites.
- `/me` and preferences.

### Milestone 2 — Core work

- Tasks, boards, notes, checklists.
- Today and Timeline read models.
- Tray and approvals.
- Focus sessions.

### Milestone 3 — Offline and trust

- Local database, outbox, sync push/pull.
- Idempotency and version checks.
- Conflicts and Conflict Review.
- Audit rows for core actions.

### Milestone 4 — Communication

- Channels, messages, threads.
- Notifications and push devices.
- Realtime gateway.
- Deep links.

### Milestone 5 — Automation

- Events, workers, rule engine.
- Rule setup, pause/resume, dry run, run history.
- Cross-workspace guardrails and audit in both spaces.

### Milestone 6 — Find and control

- Search and local index.
- Files and scanning.
- Export, delete, and recovery.
- Settings and consent history.

### Milestone 7 — Hardening

- Permission tests, rate limits, load tests.
- Backups, restore drill, monitoring.
- Accessibility and performance pass.
- Security review.

---

## 19. Acceptance checklist

Use this as the backend definition of done.

- [ ] Email/password and Google/Apple sign-in work; refresh rotates; logout revokes only this device.
- [ ] A person can belong to personal, team, and connected workspaces with different roles.
- [ ] A personal workspace is invisible to everyone else.
- [ ] Tasks, notes, boards, and approvals are isolated by workspace.
- [ ] Quick Add works offline; reconnect syncs once; retries never duplicate.
- [ ] Pull catches up after being offline; deletes stay deleted.
- [ ] Two devices editing the same sentence create one conflict with both values.
- [ ] Keep mine, keep theirs, and keep both all work and are idempotent.
- [ ] Accepting a tray item creates or updates a linked task with source and audit.
- [ ] Edit in Tray opens the task; Snooze does not exist as a user action.
- [ ] Approving a note triggers the cross-workspace rule exactly once.
- [ ] Pausing a rule stops future runs and preserves history.
- [ ] A rule cannot loop or copy unmapped personal data.
- [ ] Both workspaces can see the rule run and the created item.
- [ ] Notifications deep-link to the exact task, note, approval, message, or conflict.
- [ ] Mark-read syncs across devices.
- [ ] Search never returns a record the person cannot open.
- [ ] File uploads are scanned and served through short-lived URLs.
- [ ] Export produces a usable archive; deletion is delayed and reversible.
- [ ] Every sensitive action appears in the audit log.
- [ ] Rate limits and validation are in place for auth and sync.
- [ ] Backups restore successfully in a test environment.

---

## 20. Prototype-to-production short version

If the backend team only remembers five things:

1. **Every row belongs to a workspace.** Enforce it in the database and the API.
2. **Every retry needs an idempotency key.** Local-first clients retry.
3. **Every record has a version.** Conflicts need both values.
4. **Rules run in workers, once, with an audit trail in both workspaces.**
5. **The UI must work offline.** The server is a sync partner, not a gatekeeper.

For the screen actions and plain-language flows, see [WORKFLOW.md](WORKFLOW.md).
