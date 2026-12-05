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
| `PASSWORD_RESET_REDIRECT_URLS` | No | Comma-separated allowlisted redirect URLs for password recovery |

## Commands

- `npm start` — Start the server
- `npm run dev` — Start with `node --watch`
- `npm test` — Run the test suite (`node --test`)

## Endpoints (Phase 3)

- `GET /api/health` — Minimal health check returning `{ "status": "ok" }`

