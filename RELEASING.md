# Releasing Tickit

One page, no explanations. Full detail lives in [`SETUP.md`](SETUP.md) and
[`tickit/docs/OTA.md`](tickit/docs/OTA.md).

## Before you start

- You have push access to `UJ-Tech/TickIt` and the `gh` CLI (or the web UI).
- `EXPO_TOKEN`, `FTP_*` and `SUPABASE_*` are already set as Actions secrets.
  You never need to read their values.

## Release a new version

```powershell
# 1. Bump both numbers in tickit/app.json
#    expo.version            1.0.1 -> 1.0.2
#    expo.android.versionCode  2     -> 3

# 2. Commit and push
git add tickit/app.json
git commit -m "chore(release): v1.0.2"
git push origin main

# 3. Wait for CI to pass (it must be green before you tag)
gh run list --workflow=ci.yml --limit 1 --watch

# 4. Tag and push
git tag v1.0.2
git push origin v1.0.2

# 5. Watch the release run (~25 minutes, mostly the EAS build)
gh run list --workflow=release.yml --limit 1 --watch
```

Same thing from the web UI: **Actions → Release APK → Run workflow** and type
the exact tag instead of pushing one. The tag is free text, so `v1.0.2` and
`v1.0.2-beta.1` both work.

## Verify

```powershell
curl.exe -i https://downloads.ujjwalit.co.in/tickit/latest.json
curl.exe -I https://downloads.ujjwalit.co.in/tickit/tickit-1.0.2.apk
```

- `latest.json` → `200`, `Access-Control-Allow-Origin: *`, `Cache-Control: no-store`.
- APK → `200`, `Content-Type: application/vnd.android.package-archive`.
- `https://tickit.ujjwalit.co.in` shows the new version in the download card.
- The GitHub Release exists with the APK attached.

## Rules

- **Never reuse a tag.** The workflow refuses to overwrite an existing one.
- **Never tag from a red `main`.** The release job runs lint and tests first and
  will stop, wasting a run.
- **The tag must match `app.json`.** `v1.0.2-beta.1` implies `1.0.2`; the base
  version must equal `expo.version`.
- **Prereleases are safe to publish.** A `-beta` tag builds a GitHub prerelease
  but does not touch the production OTA or `latest.json`.
- **`versionCode` comes from EAS** (`autoIncrement: true`). `app.json`'s value is
  only a fallback, so keep it roughly in step.
- Do not hand-edit `latest.json`. The only exception is a rollback.

## Roll back a bad APK

1. Hostinger → **Files → File Manager** → `public_html/downloads/tickit/`.
2. Edit `latest.json`: point `apkUrl`, `version` and `versionCode` at the
   previous release. That APK is still online.
3. Save. The site and the in-app update check pick it up immediately.

No rebuild, no FTP upload, no cache purge.

## When something fails

| Symptom | Cause |
|---|---|
| `Tag 'vX' implies app version 'X' but tickit/app.json is 'Y'` | Forgot step 1 |
| `Tag already exists on origin` | Reusing a tag; bump the version instead |
| Release run skipped the download upload | `FTP_SERVER` secret missing |
| `latest.json` is 404 after a green run | FTP upload skipped or `FTP_REMOTE_DIR` is wrong |
| Site shows "not available" | `latest.json` missing, or its `apkUrl` is not https |
| Release never starts | Out of GitHub Actions minutes (private Free plan: 2,000/month) |
