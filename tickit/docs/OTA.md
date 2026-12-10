# OTA updates and APK releases

Tickit ships on two layers. Expo Updates handles the JavaScript layer; a new
APK is only needed when the native layer changes. This page explains the split,
how to publish each kind of change, and how to roll back.

See [SETUP.md](../../SETUP.md) for the one-time hosting and secrets setup.

---

## 1. The mental model

```
┌─────────────────────────────────────────────┐
│  Native layer (the APK binary)              │  ← new build needed
│  Android manifest, permissions, native libs,│
│  icons/splash, SDK version, package id      │
├─────────────────────────────────────────────┤
│  Update layer (JavaScript bundle + assets)  │  ← OTA can replace this
│  React components, styles, logic, copy,     │
│  bundled images/fonts read from the bundle  │
└─────────────────────────────────────────────┘
```

Expo Updates replaces **only the update layer**. It compares an update's
`runtimeVersion` with the build's native `runtimeVersion`; if they match, the
update is allowed to run on that build.

> Rule of thumb: **if the change would modify the generated native project
> (`android/` / `ios/`) or add a native dependency, it is a new build. If it is
> purely JavaScript, styling, copy, or bundled assets, it can be OTA.**

---

## 2. What counts as OTA

| Change | OTA? | Why |
|---|---|---|
| Component/JS logic, bug fixes | ✅ | Update layer only |
| Styles, colors, spacing, layout | ✅ | Update layer only |
| Copy/text/translations | ✅ | Update layer only |
| Add a screen or route (Expo Router) | ✅ | Pure JS, as long as no new native module |
| Change `EXPO_PUBLIC_*` values | ✅ | Re-bundled at update time |
| Swap an image/font the JS bundle includes | ✅ | Bundled asset |
| Feature flags read at runtime | ✅ | Update layer only |
| Add/upgrade a native library (`expo-camera`, etc.) | ❌ | Native layer changes |
| Change permissions or the Android manifest | ❌ | Native layer changes |
| App icon, splash, app name | ❌ | Native resources |
| Package id / deep-link scheme | ❌ | Native config |
| Upgrade the Expo SDK | ❌ | Native layer changes |
| Change the app version / `runtimeVersion` | ❌ | New runtime; ship a new APK |

Some `app.json` fields sit on both sides: values rendered by native code (icon,
splash, permissions, plugins, package) need a build; values read by JavaScript
at runtime can ride an update.

---

## 3. Runtime version and channels

`tickit/app.json` uses:

```json
"runtimeVersion": { "policy": "appVersion" }
```

The native `runtimeVersion` therefore equals the app version (`1.0.0`). An OTA
update only reaches builds with the **same** runtime version:

- JavaScript-only changes while the version stays `1.0.0` → installed `1.0.0`
  builds receive them.
- Bump the version to `1.0.1` → new runtime. Existing `1.0.0` builds do **not**
  receive the `1.0.1` update; they need the new APK.

Channels route updates to build types (`tickit/eas.json`):

| Profile | Channel | Used for |
|---|---|---|
| `development` | `development` | Dev clients |
| `preview` | `preview` | Testing an OTA before production |
| `production` | `production` | Public APK and OTA |

---

## 4. Publishing an OTA

```bash
cd tickit
npx eas-cli@latest update \
  --channel production \
  --environment production \
  --message "Fix slide-to-start contrast" \
  --non-interactive
```

- Use `--channel`, not `--branch`; the channel maps to the branch.
- `--environment production` selects the EAS environment variables. Without it
  the bundle can be built without `EXPO_PUBLIC_API_URL` and fall back to
  `localhost` — a production-breaking bug. The release workflow also sets the
  variable inline as a second safety net.
- `--message` becomes the update label in the EAS dashboard.

The release workflow publishes an OTA update automatically after each **stable**
APK build (see [`.github/workflows/release.yml`](../../.github/workflows/release.yml)),
with `continue-on-error` so a failed OTA does not block the APK release.
Prerelease tags (`v1.2.0-beta.1`, …) skip the production OTA: they share the
stable runtime version, so publishing them would reach users who did not opt in.

For an OTA-only change you can skip the APK build entirely. Bump nothing in
`app.json` and publish to `production`.

---

## 5. Publishing a new APK

Releases are **manual only**:

- push a tag: `git tag v1.2.0 && git push origin v1.2.0`, or
- run **Actions → Release APK → Run workflow** and type the exact tag
  (`v1.2.0`, `v1.2.0-beta.1`, …).

Before running:

1. Bump `version` (and keep `android.versionCode` increasing) in
   `tickit/app.json`. The workflow fails if the tag's base version does not
   match `app.json`.
2. Commit and push the bump to `main`.
3. Run the workflow. It builds with the `production` profile, uploads the APK
   to the GitHub Release, stages `latest.json`, and uploads both to
   `downloads.ujjwalit.co.in`.

The GitHub Release is private/internal when the repository is private; the
public download lives on the downloads host and is linked from the website.

---

## 6. How the app checks for updates

Settings → **Check for updates** does two checks:

1. **OTA first.** `expo-updates` asks Expo for a JavaScript bundle. If one is
   available it downloads and reloads.
2. **Native build second.** If no OTA exists, the app fetches
   `https://downloads.ujjwalit.co.in/tickit/latest.json` and compares the
   manifest's `versionCode` with the installed build's versionCode (read with
   `expo-constants`, so no new native dependency is required). When the
   manifest is newer, the row becomes **Download update** and opens the APK URL
   in the browser.

This means a native change (permissions, native library, icon) always has a
discoverable download path, even though Android cannot install it silently.

---

## 7. Testing an OTA

1. Install a **preview** build (`channel: preview`).
2. Publish to preview:
   `npx eas-cli@latest update --channel preview --environment production --message "test"`.
3. Force-close and reopen the app up to twice. Release builds download in the
   background and apply on restart; a dev build loads it from the Extensions
   tab.
4. Confirm the change, then publish the same commit to `production`.

---

## 8. Rollback

- **Bad OTA:** EAS dashboard → the channel → **Republish** the last known-good
  update. Or `eas update:list` to find the group, then republish it. Users get
  the rollback on next launch.
- **Bad APK:** point `latest.json` back to the previous APK and re-upload. Old
  APKs stay at their versioned URLs, so a rollback is a manifest edit.
- **Bad backend deploy:** Render → the service → roll back to the previous
  deploy.

---

## 9. Checklist before every release

- [ ] Is this JS/style/copy/asset only? If yes, an OTA is enough.
- [ ] For a native change: `version` bumped, `android.versionCode` increasing,
      tag matches `app.json`, and the APK installs over the old build.
- [ ] `runtimeVersion` unchanged for an OTA; changed only with a new APK.
- [ ] `EXPO_PUBLIC_API_URL` is correct (`--environment production`).
- [ ] Tested on a preview build or emulator.
- [ ] Message/notes are descriptive.
- [ ] Known rollback point recorded.
