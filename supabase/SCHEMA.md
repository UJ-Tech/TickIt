# Tickit — Database Schema Plan

This folder holds the Supabase schema for Tickit, split into phases so it can
land incrementally. It follows `tickit_app/prototype/BACKEND_WIRING.md` and the
product flow in `tickit/design.md`.

## How this maps to Supabase

`BACKEND_WIRING.md` describes a custom API. On Supabase, most of it becomes
Postgres + Row Level Security (RLS):

| BACKEND_WIRING.md | Supabase |
| --- | --- |
| `POST /auth/register`, `/auth/login`, `/auth/refresh`, `/auth/logout`, OAuth | **Supabase Auth** (built in) |
| Forgot password | `supabase.auth.resetPasswordForEmail()` (built in) |
| `users` table | `auth.users` (managed) + `public.profiles` (owned by us) |
| Workspaces, memberships, invites | Postgres tables + RLS (done below) |
| Tasks, notes, boards, approvals, focus, chat, rules, sync, audit | Postgres tables + RLS (later phases) |

> **Every row belongs to a workspace.** RLS is the second enforcement layer;
> the API/app must still check permissions. That is the core rule of the product.

## Phases and files

Apply in order. Each file is a Supabase CLI migration.

| # | File | Scope | Status |
| --- | --- | --- | --- |
| 1 | `migrations/20261205000001_foundation.sql` | enums, `set_updated_at()`, permission helpers | ✅ done |
| 2 | `migrations/20261205000002_auth.sql` | `profiles`, `user_preferences`, `devices`, signup trigger | ✅ done |
| 3 | `migrations/20261205000003_workspaces.sql` | `workspaces`, `memberships`, `invites`, `connections`, invite/leave RPCs | ✅ done |
| 4 | `2026..._core_work.sql` | `boards`, `board_columns`, `tasks`, `task_collaborators`, `notes`, `note_checklists`, `approvals`, `focus_sessions` | ⏳ next (Milestone 2) |
| 5 | `2026..._sync.sql` | `sync_changes`, `sync_operations`, `conflicts`, `audit_logs` | ⏳ (Milestone 3) |
| 6 | `2026..._communication.sql` | `channels`, `channel_members`, `messages`, `message_reactions`, `notifications`, `notification_preferences` | ⏳ (Milestone 4) |
| 7 | `2026..._automation.sql` | `rules`, `rule_runs`, `events` | ⏳ (Milestone 5) |
| 8 | `2026..._find_control.sql` | `files`, `export_jobs`, `deletion_jobs`, search indexes | ⏳ (Milestone 6) |
| 9 | `20261206000014_account_deletion_and_goals.sql` | deletion request timestamps, job lifecycle, daily focus target | ⏳ (Milestone 7) |

`BACKEND_WIRING.md` §18 lists the same milestones with acceptance criteria.

## Tables in Phase 1

### `profiles`
One row per `auth.users` row. Created automatically by the signup trigger.
Holds `name`, optional self-managed `job_title`, `email` (display copy),
`avatar_url`, `time_zone`, `locale`, soft-delete `deleted_at`, and the
server-owned `deletion_requested_at` / `deletion_scheduled_for` lifecycle.

### `user_preferences`
One row per user. `theme`, `push_enabled`, `quiet_hours` (jsonb),
`analytics_consent`, `offline_sync_enabled`, `focus_cadence_minutes`, and the
personal `daily_focus_minutes_goal`
(25 / 45 / 50 — the Workspace Setup cadence).

### `devices`
Push tokens: `user_id`, `push_token`, `platform`, `last_seen_at`.

### `workspaces`
The hard boundary. `name`, `kind` (`personal` | `team`), `owner_id`, `icon`,
`settings` (jsonb), soft-delete. Creating a workspace inserts the creator's
owner membership automatically.

### `memberships`
`workspace_id`, `user_id`, `role` (`owner` | `admin` | `member` | `guest`),
`status` (`active` | `invited` | `removed`). Unique per workspace+user.

### `invites`
Email invites for **team** workspaces only (personal has none). Stores a
**hash** of the link token, `role`, expiry, acceptance. Applicants accept via
the `accept_invite(token)` RPC.

### `connections`
Approved links between two workspaces, used later by cross-workspace rules.
Visible only to people who are members of **both** spaces.

## RLS summary

| Table | Read | Write |
| --- | --- | --- |
| `profiles` | own row + teammates in shared workspaces | own row |
| `user_preferences` | own | own |
| `devices` | own | own (insert/update/delete) |
| `workspaces` | members | insert self-owned; update owner/admin; delete owner |
| `memberships` | members of that workspace | update/delete owner/admin; create **only** via trigger/RPC |
| `invites` | owner/admin | owner/admin; team workspaces only |
| `connections` | members of both spaces | create: source admin; approve: target admin |

`memberships` deliberately has **no INSERT policy**. Joining happens only
through `accept_invite()` (SECURITY DEFINER). Leaving uses `leave_workspace()`.

## Auth: Supabase Auth vs. Express — decide this first

The schema assumes **Supabase Auth issues the JWT**, because every RLS policy
calls `auth.uid()`, which reads the `sub` claim of the Supabase JWT. If the
Express backend invents its own users/sessions, `auth.uid()` is `null` and
**every RLS policy fails closed** (the DB returns nothing / rejects writes).

### API keys in 2026: publishable vs. secret

Supabase is deprecating the legacy `anon` and `service_role` JWT keys (early
2027). The replacements are:

| Old | New | Where it goes | Postgres role |
| --- | --- | --- | --- |
| `anon` (JWT) | `sb_publishable_...` | Mobile app, web, any shipped client | `anon` when signed out, `authenticated` when a user JWT is present |
| `service_role` (JWT) | `sb_secret_...` | Server only (Express, workers) | `service_role` — **BYPASSRLS** |

**Key point: a publishable key is not a user identity.** It identifies the
project. The *user* is still identified by their Supabase **access token**
(JWT) sent in the `Authorization: Bearer` header. The publishable key goes in
the `apikey` header; the user token goes in `Authorization`. `supabase-js`
does both for you:

```ts
// Safe in the app. After signInWithPassword(), supabase-js automatically
// attaches the user's access token, so RLS sees auth.uid().
const supabase = createClient(SUPABASE_URL, PUBLISHABLE_KEY)
```

| Request | Postgres role | RLS |
| --- | --- | --- |
| publishable key only | `anon` | applied (usually zero access) |
| publishable key + user JWT | `authenticated` | applied, `auth.uid()` set |
| secret key | `service_role` | **skipped** |

So "we use publishable + secret keys" does **not** replace the user token.
Your three options are unchanged:

Pick one of these:

### Option A (recommended) — Supabase Auth for identity
- App (or Express) calls `supabase.auth.signUp`, `signInWithPassword`,
  `resetPasswordForEmail`, `signInWithOAuth`.
- Supabase sends the forgot-password email and handles token expiry/rotation.
- Express either (a) forwards the user's `Authorization: Bearer <access-token>`
  to a publishable-key client so RLS applies, or (b) verifies the token with
  the project's JWKS endpoint
  (`https://<ref>.supabase.co/auth/v1/.well-known/jwks.json`) and only then
  acts. RLS must see the user token — the publishable key alone is not a user.
- No custom password hashing, no custom sessions table. This is the least code
  and the safest.

### Option B — Express as a thin wrapper over Supabase Auth
- Express exposes `/auth/*` but internally uses the Supabase **admin API**
  (`supabase.auth.admin.createUser`, `generateLink`, etc.) with the **secret
  key**.
- Never hash passwords yourself; never store passwords in your own table.
- Still return Supabase access/refresh tokens to the client, so subsequent
  requests carry the user JWT and RLS works.

### Option C — fully custom auth (not recommended)
- You would have to mint JWTs that Supabase/Postgres accept (Signing Keys /
  third-party auth) and keep sessions/refresh rotation yourself.
- This is the most work and the least compatible with the schema as written.

> ⚠️ If Express uses the **secret key** (`sb_secret_...`, formerly
> `service_role`) for normal user requests, RLS is bypassed and any permission
> bug becomes a data leak. Use the secret key only for admin jobs and auth
> admin calls — never for reads/writes that should belong to a user.

> ℹ️ JWT verification: new Supabase projects sign access tokens with asymmetric
> signing keys (ES256). Verify with the JWKS endpoint above or
> `supabase.auth.getClaims()`, not the legacy JWT secret. Supabase products
> already do this for you when RLS is in use.

### Recommended topology: App → Express → Supabase

```text
App (Expo)            Express                       Supabase
   │  HTTP + session     │                             │
   │ ──────────────────> │  supabase-js per request    │
   │  Authorization:     │  apikey: publishable key    │
   │  Bearer <accessJWT> │  Authorization: <accessJWT> │ ──> Postgres + RLS
```

"Express uses the session" is correct **if the session is the Supabase session**
(access token + refresh token), and Express forwards the user's access token to
Supabase on every request. That keeps `auth.uid()` populated and RLS active.

```ts
// requireUser: verify the incoming Supabase access token
import { createRemoteJWKSet, jwtVerify } from 'jose'

const JWKS = createRemoteJWKSet(
  new URL(`${process.env.SUPABASE_URL}/auth/v1/.well-known/jwks.json`)
)

export async function requireUser(req, res, next) {
  const token = req.headers.authorization?.replace(/^Bearer /i, '')
  if (!token) return res.status(401).json({ error: { code: 'unauthorized' } })
  try {
    const { payload } = await jwtVerify(token, JWKS)
    req.userId = payload.sub
    req.accessToken = token
    next()
  } catch {
    res.status(401).json({ error: { code: 'unauthorized' } })
  }
}
```

```ts
// dbFor: a NEW client per request, carrying that user's token → RLS applies
export function dbFor(req) {
  return createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_PUBLISHABLE_KEY!,   // sb_publishable_...
    {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: { headers: { Authorization: `Bearer ${req.accessToken}` } },
    }
  )
}
```

```ts
app.get('/v1/workspaces', requireUser, async (req, res) => {
  const { data, error } = await dbFor(req)
    .from('workspaces')
    .select('id, name, kind, memberships(role)')
  if (error) return res.status(400).json({ error })
  res.json({ workspaces: data })
})
```

Rules for this topology:

- **One Supabase client per request.** Never cache a client that holds one
  user's token and reuse it for another request — that leaks sessions.
- **Token lifetime.** The access token expires (default ~1 hour). Either the
  app refreshes it with `supabase.auth.refreshSession()` and sends a fresh
  token, or Express owns the refresh token and calls
  `POST /auth/v1/token?grant_type=refresh_token` server-side, storing the
  rotated refresh token securely. Rotate, don't reuse.
- **Secret key stays for admin only** (auth admin, jobs, exports). It bypasses
  RLS by design.

> ⚠️ **Direct Postgres connections bypass RLS.** If Express connects with a
> connection string (`pg`, Prisma, Drizzle, Knex), it authenticates as the
> `postgres` role, which owns the tables and skips RLS. The Express session is
> then *not* applied to Postgres. You would need to run each transaction with
> `set local role authenticated;` and
> `set local request.jwt.claims = '{"sub":"<user-id>"}'`, or deliberately use
> the secret key and do all authorization in Express. Pick one; don't assume
> RLS is running because the schema says so.

### Which Supabase package is "supabase-server"?

| Package | Use it for | Express? |
| --- | --- | --- |
| `@supabase/supabase-js` | Server-side client for Node/Express, workers, scripts | ✅ **Yes — this one** |
| `@supabase/server` | `withSupabase()` for **Edge Functions** (Deno) | ❌ Not for Express |
| `@supabase/ssr` | Cookie-based sessions for Next.js / Remix / SvelteKit SSR | Only if using cookie auth |

If your friend says "supabase-server", confirm he means **`@supabase/supabase-js`
inside the Express server**. `@supabase/server` is an Edge Functions SDK and
does not run in Express.

### End-to-end request flow (Express + supabase-js)

1. **Signup** — app calls `supabase.auth.signUp({ email, password })` (or
   Express does via admin API). The DB trigger creates `profiles` +
   `user_preferences` automatically.
2. **Login** — app calls `supabase.auth.signInWithPassword(...)`. It receives
   an access token (JWT, ~1 h) and a refresh token.
3. **Call Express** — app sends `Authorization: Bearer <access token>`.
4. **Express middleware** — verifies the JWT (JWKS) and builds a per-request
   `supabase-js` client with the **publishable key + the user's token**.
5. **Query** — PostgREST maps the token to the `authenticated` role; RLS sees
   `auth.uid()` and filters by workspace membership.
6. **Token expiry** — app (or Express) refreshes with
   `supabase.auth.refreshSession()` / `grant_type=refresh_token`, then retries.
7. **Forgot password** — the app calls `POST /api/auth/forgot-password`, which
   runs `supabase.auth.resetPasswordForEmail(email, { redirectTo })`
   (`redirectTo` must be allowlisted in `PASSWORD_RESET_REDIRECT_URLS`). Supabase
   emails the link; the app opens `/reset-password`, keeps the recovery access
   token from the URL, and posts it to `POST /api/auth/reset-password`, which
   calls `updateUser({ password })`.
8. **Logout** — `supabase.auth.signOut()` revokes the refresh token; Express
   rejects the now-invalid access token.

## Applying the migrations

```bash
# once, at repo root
npx supabase login
npx supabase link --project-ref <your-project-ref>

# push all pending migrations to the linked project
npx supabase db push
```

Local-only workflow:

```bash
npx supabase start
npx supabase db reset   # drops + replays all migrations
```

Generate TypeScript types for the Express backend and the app:

```bash
npx supabase gen types typescript --project-id <ref> > tickit/src/types/database.ts
```

## Supabase dashboard settings to complete auth

- Authentication → Providers → Email: enabled.
- Authentication → URL Configuration: add the app deep link used by the reset
  email, e.g. `com.tickit.app://reset-password` and the local dev URL.
- Email templates: customize "Reset password" / "Confirm signup" if needed.
- Decide whether email confirmation is required before first sign-in.

## Is the database "complete" after Phase 1?

**No — Phase 1 is the identity + workspace foundation, not the whole product.**
After running migrations 0001–0003 you have everything needed for:

- signup / login / logout / forgot password (via Supabase Auth),
- profile and preference edits,
- workspace create / switch / list,
- team invites and joining,
- roles and workspace-level permissions for later tables.

Still to come (later phases): tasks, boards, notes, checklists, approvals,
focus sessions, offline sync + conflicts, audit, chat, notifications, rules,
search, files, export/deletion. The app's screens currently need those tables
before their actions can be persisted.

## Conventions for every future table

- `id uuid primary key default gen_random_uuid()`.
- `workspace_id` on every work object, `references public.workspaces(id)`.
- `created_at` / `updated_at timestamptz not null default now()` + the
  `set_updated_at()` trigger.
- Soft delete with `deleted_at` (needed for sync tombstones).
- `version int not null default 1` on editable records (needed for conflicts).
- Enable RLS on every table; write policies in the same migration.
- Never expose `auth.users` directly; use `profiles`.
