# Tickit production setup

This is the one-time runbook for shipping Tickit without Google Play. The app
is built by EAS, released from GitHub Actions, downloaded from Hostinger, and
promoted by a Netlify site.

For what counts as an OTA update and how to publish one, see
[`tickit/docs/OTA.md`](tickit/docs/OTA.md).

---

## Architecture

| Purpose | Hostname | Host | DNS |
|---|---|---|---|
| Download page | `tickit.ujjwalit.co.in` | Netlify | CNAME → `<site>.netlify.app` |
| APKs + manifests | `downloads.ujjwalit.co.in` | Hostinger | subdomain record |
| API | `tickit-n3pe.onrender.com` | Render | unchanged |

DNS stays on Hostinger; no nameserver change is required.

Downloads are organised per app so the same host can serve future projects:

```text
downloads.ujjwalit.co.in/
├── .htaccess
├── tickit/
│   ├── latest.json
│   └── tickit-<version>.apk
└── <future-app>/
    ├── latest.json
    └── <app>-<version>.apk
```

`latest.json` is what the website and the in-app native update check read:

```json
{
  "slug": "tickit",
  "name": "Tickit",
  "version": "1.2.0",
  "versionCode": 12,
  "tag": "v1.2.0",
  "apkUrl": "https://downloads.ujjwalit.co.in/tickit/tickit-1.2.0.apk",
  "sha256": "…",
  "sizeBytes": 12345678,
  "notes": "…",
  "publishedAt": "2026-12-10T00:00:00.000Z"
}
```

---

## 1. GitHub secrets

Repository → **Settings → Secrets and variables → Actions**:

| Secret | Used by | Notes |
|---|---|---|
| `EXPO_TOKEN` | EAS build + OTA | Existing token |
| `FTP_SERVER` | Hostinger upload | FTP hostname |
| `FTP_USERNAME` | Hostinger upload | FTP user scoped to downloads |
| `FTP_PASSWORD` | Hostinger upload | |
| `FTP_PORT` | Hostinger upload | Optional, defaults to `21` |
| `FTP_PROTOCOL` | Hostinger upload | Optional, `ftps` (default) or `ftp` |
| `FTP_REMOTE_DIR` | Hostinger upload | Downloads document root (no trailing slash), e.g. `/domains/ujjwalit.co.in/public_html/downloads` |
| `SUPABASE_URL` | Deletion worker | Project URL |
| `SUPABASE_PUBLISHABLE_KEY` | Deletion worker | Required by config validation |
| `SUPABASE_SECRET_KEY` | Deletion worker | Service-role key; never put it in the app |
| `API_BASE_URL` | Keep-warm workflow | Optional; defaults to `https://tickit-n3pe.onrender.com` |
| `NETLIFY_AUTH_TOKEN` | Netlify CLI deploy | Only if not connecting the repo |
| `NETLIFY_SITE_ID` | Netlify CLI deploy | Only if not connecting the repo |

The Hostinger upload step is skipped automatically while `FTP_SERVER` is unset,
so a release still succeeds before the downloads host is ready.

---

## 2. Hostinger downloads host

1. hPanel → **Domains → Subdomains** → create `downloads`. Note its document
   root.
2. Copy [`deploy/hostinger/downloads.htaccess`](deploy/hostinger/downloads.htaccess)
   into that document root. It disables directory listing, adds CORS + no-cache
   for `latest.json`, and long cache + the APK MIME type for `.apk` files.
3. hPanel → **Files → FTP Accounts** → create an FTP user restricted to the
   downloads folder. Prefer FTPS/SFTP if offered.
4. Put the credentials in the GitHub secrets above (`FTP_REMOTE_DIR` is the
   document root, not the FTP home directory, if they differ).
5. Verify after the first release:

```bash
curl -i https://downloads.ujjwalit.co.in/tickit/latest.json
curl -I https://downloads.ujjwalit.co.in/tickit/tickit-1.0.0.apk
```

`latest.json` must return `Access-Control-Allow-Origin: *` and
`Cache-Control: no-store`; the APK must return
`Content-Type: application/vnd.android.package-archive`.

The release workflow stages files with
[`scripts/publish-downloads.mjs`](scripts/publish-downloads.mjs) and uploads
them with `SamKirkland/FTP-Deploy-Action`. Each release uploads with its own
sync-state file (`.ftp-deploy-state-<tag>.json`, blocked by `.htaccess`), so the
deploy is additive: APKs from earlier releases are never removed. Old APKs stay
online at their versioned URLs, which makes a manifest rollback a one-line edit.

---

## 3. Netlify site

The site lives in [`website/`](website/) and is built with Vite + Tailwind CSS +
GSAP. Root [`netlify.toml`](netlify.toml) sets `base = "website"` and publishes
`website/dist`.

### Option A — connect the repository (recommended)

1. Netlify → **Add new site → Import an existing project** → GitHub →
   `Ujjwalit-Co/Tickit`.
2. Build command `npm run build`, publish directory `dist` (already in
   `netlify.toml`), base `website`.
3. Node version is pinned to 22 in `netlify.toml`.
4. Add the custom domain `tickit.ujjwalit.co.in`.
5. At Hostinger DNS, add `CNAME tickit → <site>.netlify.app`.
6. Wait for Netlify TLS, then open the site and confirm the download card shows
   the current version and APK link.

Because the repository goes private, make sure Netlify's GitHub App still has
access to it after the visibility change.

### Option B — deploy from GitHub Actions

Store `NETLIFY_AUTH_TOKEN` and `NETLIFY_SITE_ID`, then run:

```bash
cd website
npm ci
npm run build
npx netlify-cli@latest deploy --prod --dir=dist \
  --site "$NETLIFY_SITE_ID" --auth "$NETLIFY_AUTH_TOKEN"
```

The manifest URL can be overridden at build time with
`VITE_RELEASE_MANIFEST_URL` (useful for previews).

---

## 4. Releases

Releases are manual only. See [OTA.md](tickit/docs/OTA.md#5-publishing-a-new-apk)
for the full steps. Short version:

1. Bump `version` and `android.versionCode` in `tickit/app.json`.
2. Commit and push to `main`.
3. Either push a tag (`git tag v1.2.0 && git push origin v1.2.0`) or run
   **Actions → Release APK** and type `v1.2.0`.

The workflow validates the tag, builds the production APK, publishes the OTA
bundle, writes the changelog, stages `latest.json`, uploads to Hostinger, and
creates/updates the GitHub Release with the APK attached.

---

## 5. Render free-tier mitigations

Render pauses a free web service after ~15 minutes idle. Tickit keeps one free
service inside the 750-hour monthly allowance and mitigates the pause rather
than upgrading:

- **Keep-warm:** [`.github/workflows/keep-warm.yml`](.github/workflows/keep-warm.yml)
  pings `/api/health/db` every 10 minutes. GitHub cron is best-effort, so it can
  start late.
- **DB keep-alive:** `/api/health/db` runs a tiny Supabase query (cached for
  10 seconds), which also stops Supabase's free project pausing after a week of
  inactivity. `/api/health` stays static so Render health checks never depend on
  the database.
- **Client patience:** `tickit/src/api/client.js` waits 35 seconds and retries
  one safe `GET`/`HEAD` with a "waking up" message. Writes are never retried, so
  a timeout cannot duplicate a task.
- **Deletion worker:** [`.github/workflows/account-deletions.yml`](.github/workflows/account-deletions.yml)
  runs daily at 02:17 UTC (and on demand) with the Supabase secret key.

Optional: point UptimeRobot at `/api/health/db` for alerting if you want email
when the API or database is down.

---

## 6. App update checks

Settings → **Check for updates** currently:

1. Asks Expo Updates for a JavaScript bundle and reloads if one exists.
2. If not, fetches `latest.json` and compares `versionCode` with the installed
   build (via `expo-constants`, no new native dependency).
3. When the manifest is newer, the row becomes **Download update** and opens
   the APK in the browser.

A native build can never install silently on Android; the browser download is
the expected path for permissions, native libraries, and icon changes.

---

## 7. Going private

Before flipping the repository to private:

- [ ] Run a secret scan (`gitleaks git` or `gitleaks detect`) and rotate
      anything exposed.
- [ ] Confirm Render's GitHub App can still read the private repository
      (GitHub → Settings → Applications → Render → Configure).
- [ ] Confirm Netlify can still deploy (repo connection) or use the CLI secrets.
- [ ] Back up the Android keystore: `cd tickit && npx eas-cli credentials -p android`.
- [ ] Enable branch protection on `main` (require PR + CI, no force pushes).
- [ ] Enable Dependabot and secret scanning / push protection.
- [ ] Keep every key in Actions secrets; `.gitignore` already excludes `.env`,
      keystores, and `EXPO_TOKEN.txt`.

Then GitHub → **Settings → General → Danger Zone → Change visibility → Private**.

---

## 8. Verification checklist

- [ ] Only the intended tags and releases exist
      (`gh release list`); stale beta releases are deleted.
- [ ] A manual release with a typed tag builds and creates the GitHub Release.
- [ ] `latest.json` and the APK are reachable over HTTPS from the downloads host.
- [ ] CORS is present on `latest.json` and the website can fetch it.
- [ ] `tickit.ujjwalit.co.in` serves the site with TLS and a working download.
- [ ] Settings shows **Download update** when the manifest is newer.
- [ ] `/api/health` returns `{ "status": "ok" }`; `/api/health/db` returns
      `{ "status": "ok", "database": "reachable" }`.
- [ ] Keep-warm and account-deletion workflows succeed.
- [ ] Privacy and Terms pages are live.
- [ ] Keystore backed up and secret scan clean.
- [ ] Repository private, with Render and Netlify still deploying.
