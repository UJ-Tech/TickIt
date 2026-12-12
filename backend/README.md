# TickIt Backend

Secure Node.js + Express.js backend foundation for **TickIt** (Ujjwalit Technologies Pvt Ltd), integrated with **Supabase Auth** and **PostgreSQL** via Supabase.

> **Current Status:** Phase 3 (Backend Foundation) — Core Express infrastructure, environment validation, Supabase client factories, security headers, CORS, rate limiting, centralized error handling, secret-redacting logger, and `/api/health` are implemented. Authentication endpoints and workspace authorization will be added in Phases 4–5 once the Supabase schema and RLS policies are confirmed.

## Tech Stack

- **Runtime:** Node.js (>= 20)
- **Framework:** Express.js
- **Auth & Database:** Supabase (`@supabase/supabase-js`) using `SUPABASE_PUBLISHABLE_KEY` + per-request user-scoped clients
- **Security:** `helmet`, `cors`, `express-rate-limit`

## Setup

1. Install dependencies:
   ```powershell
   cd backend
   npm install
   ```
2. Create `.env` from `.env.example` and fill in your Supabase project values:
   ```powershell
   Copy-Item .env.example .env
   ```

## Environment Variables

| Variable | Required | Description |
| --- | --- | --- |
| `NODE_ENV` | No | `development`, `test`, or `production` (default: `development`) |
| `PORT` | No | HTTP port (default: `4000`) |
| `ALLOWED_ORIGINS` | No | Comma-separated CORS allowlist |
| `SUPABASE_URL` | Yes | Your Supabase project URL |
| `SUPABASE_PUBLISHABLE_KEY` | Yes | Your Supabase publishable key (`sb_publishable_...`; never use `sb_secret_...` here) |
| `SUPABASE_SECRET_KEY` | Only for the deletion worker | Supabase secret key; never expose it to the app or HTTP API. `SUPABASE_SERVICE_ROLE_KEY` is accepted for older projects. |
| `ACCOUNT_DELETION_GRACE_DAYS` | No | Reversible deletion window, from 1–90 days (default: `14`) |
| `PASSWORD_RESET_REDIRECT_URLS` | No | Comma-separated allowlisted redirect URLs for password recovery |
| `EMAIL_PROVIDER` | No | `smtp`, `resend`, or `log` (default: inferred, else `log`) |
| `SMTP_HOST` | With SMTP | Relay host, e.g. `smtp-relay.brevo.com` |
| `SMTP_PORT` | No | Relay port (default `587`; `465` implies TLS) |
| `SMTP_USER` | With SMTP | SMTP login (for Brevo, your account email) |
| `SMTP_PASS` | With SMTP | SMTP key (for Brevo, the SMTP key, not your password) |
| `SMTP_SECURE` | No | Force implicit TLS; inferred from port `465` |
| `EMAIL_FROM` | No | Verified sender, e.g. `Tickit <no-reply@yourdomain.com>` |
| `RESEND_API_KEY` | No | Only when `EMAIL_PROVIDER=resend` |

## Email delivery

Invites and "export ready" notices go through one of three transports:

- **SMTP** (`EMAIL_PROVIDER=smtp`) — works with Brevo, Mailgun, SES, or a company
  relay. For Brevo: host `smtp-relay.brevo.com`, port `587`, `SMTP_USER` is your
  Brevo login, `SMTP_PASS` is an SMTP key from Brevo → SMTP & API → SMTP. The
  `EMAIL_FROM` address must be verified as a sender in Brevo or the relay will
  reject the message.
- **Resend** (`EMAIL_PROVIDER=resend`) — HTTPS API, needs `RESEND_API_KEY`.
- **Log** (default) — structured logging only, so invite flows never fail in
  local or test runs.

A rejected message is returned as `{ sent: false, reason }`, so the invite still
succeeds in-app and the caller can show the invite code as a fallback.

## Commands

- `npm start` — Start the server
- `npm run dev` — Start with `node --watch`
- `npm test` — Run the test suite (`node --test`)

## Account-deletion worker

Run `npm run process-account-deletions` from a daily scheduler in the secure
server environment that holds `SUPABASE_SECRET_KEY`. The repository runs it from
`.github/workflows/account-deletions.yml` (daily + manual dispatch) because
Render's free tier has no cron jobs. It runs outside the HTTP request that
schedules deletion, deletes personal workspaces first so their data can cascade,
then permanently deletes the Supabase Auth user. It intentionally fails an owned
team workspace instead of silently erasing collaborators' data; transfer
ownership or explicitly close that workspace before the next run.

## Endpoints

- `GET /api/health` — Static health check returning `{ "status": "ok" }`; safe
  for Render deploy health checks.
- `GET /api/health/db` — Runs a tiny Supabase query (cached 10 s) and returns
  `{ "status": "ok", "database": "reachable" }`, or `503` when the database is
  unreachable or times out. Used by the uptime monitor that keeps Render and
  Supabase awake.

