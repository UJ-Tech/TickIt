# Tickit

Tickit is a calm, offline-first productivity app for people who move between personal and team work. It follows one simple loop:

**Capture → Triage → Plan → Focus → Finish → Learn**

A workspace is a separate place for a person or a team. Personal work stays private, team work is shared, and work moves between connected workspaces only through an explicit approval, rule, or shared item.

This repository holds everything for Tickit: the mobile app, the clickable prototype, and the design documents. Tickit is built by **Ujjwalit Technologies Pvt Ltd**.

## What is in this repository

| Folder | What it is |
| --- | --- |
| [`tickit/`](tickit/) | The **Android app** built with Expo / React Native, with every screen wired to the API. |
| [`backend/`](backend/) | The **Express API** for auth, workspaces, tasks, sync, exports and account deletion. |
| [`website/`](website/) | The **public download site** (Vite + Tailwind CSS + GSAP), deployed to Netlify. |
| [`supabase/`](supabase/) | Database migrations and schema notes. |
| [`tickit_app/`](tickit_app/) | The **product and design references**: clickable HTML prototype, original screen designs, and design tokens. |

## How to use

There are two ways to explore Tickit: open the prototype in a browser (no install needed), or run the real mobile app.

### 1. Open the prototype (easiest)

1. Open `tickit_app/prototype/index.html` in any web browser.
2. Keep an internet connection on first load (it uses CDN fonts and icons).
3. Use the toolbar to jump between the 19 screens, or click through the phone.

If your browser blocks local files, run a tiny server instead:

```powershell
cd tickit_app/prototype
npx serve .
```

Then open the address shown in the terminal (for example `http://localhost:3000`).

### 2. Run the mobile app

You need **Node.js 20+** and `npm`.

```powershell
cd tickit
npm install
npm start
```

Then:

- press `a` for an Android emulator,
- press `i` for an iOS simulator,
- or scan the QR code with the **Expo Go** app on your phone,
- or press `w` for a browser preview.

Other useful commands (run inside `tickit/`):

| Command | What it does |
| --- | --- |
| `npm start` | Start the Expo development server |
| `npm run android` | Open on Android |
| `npm run ios` | Open on iOS |
| `npm run web` | Open in the browser |
| `npm run lint` | Check the code with ESLint |
| `npx expo-doctor` | Check the project setup |

### 3. Run the API and the website

```powershell
cd backend
npm install
npm run dev        # http://localhost:4000

cd ../website
npm install
npm run dev        # Vite dev server
```

The app reads the API base from `EXPO_PUBLIC_API_URL` (see
`tickit/.env.example`). Without it, the Android emulator uses
`http://10.0.2.2:4000`.

## Read the docs (start here)

- [`tickit/design.md`](tickit/design.md) — **Start here.** Tickit explained in very simple language, with a complete story of Ujjwal setting up a team and using every screen.
- [`tickit/README.md`](tickit/README.md) — how the app is built, the project structure, and the 19-screen route map.
- [`tickit/docs/OTA.md`](tickit/docs/OTA.md) — OTA vs. new-APK releases, publishing, testing, and rollback.
- [`SETUP.md`](SETUP.md) — the production runbook: Hostinger, Netlify, secrets, Render mitigations, and going private.
- [`RELEASING.md`](RELEASING.md) - the one-page release checklist for the team.
- [`tickit_app/prototype/README.md`](tickit_app/prototype/README.md) — how to use the clickable prototype.
- [`tickit_app/prototype/WORKFLOW.md`](tickit_app/prototype/WORKFLOW.md) — the complete screen-by-screen workflow.
- [`tickit_app/prototype/BACKEND_WIRING.md`](tickit_app/prototype/BACKEND_WIRING.md) — how the UI will connect to a backend (API, data model, sync, permissions).
- [`tickit_app/warm_pill_productivity/DESIGN.md`](tickit_app/warm_pill_productivity/DESIGN.md) — the visual design tokens the app uses.

The other folders in `tickit_app/` (for example `splash_welcome_to_tickit/`, `today_clean_timeline_hourly_tasks/`) hold the original screen designs (`code.html` and `screen.png`) used as references.

## Current status

Tickit runs on real data. Every screen is wired to the Express API in
`backend/`, and the app is distributed directly as a signed Android APK:

- **Auth:** email/password, Google OAuth, password reset, change password, and
  a 14-day account deletion flow with data export.
- **Work:** tasks, repeats, Today, Timeline, Boards, notes, checklists,
  comments, approvals, channels, and team permissions.
- **Offline:** optimistic writes, a persisted outbox, pull-based sync, and
  conflict review.
- **Focus:** timer, session history, streak, and daily goal.
- **Platform:** push registration, reminders, OTA JavaScript updates, and a
  native update check for new APKs.

Releases are manual and documented in [`SETUP.md`](SETUP.md). The app is not on
Google Play; the public download lives at
`https://tickit.ujjwalit.co.in` and the APK/manifest host is
`https://downloads.ujjwalit.co.in`.

## Repository layout

```text
.
├── README.md                       ← this file
├── SETUP.md                        ← production runbook
├── LICENSE                         ← MIT license, Ujjwalit Technologies Private Limited
├── tickit/                         ← Expo Android app
│   ├── design.md                   plain-language design and flow
│   ├── docs/OTA.md                 OTA vs. APK release guide
│   ├── README.md                   app docs and screen map
│   ├── src/app/                    Expo Router screens
│   ├── src/components/             shared components
│   └── LICENSES/Expo-MIT.txt       Expo third-party attribution
├── backend/                        ← Express API and scheduled workers
├── website/                        ← Netlify download site (Vite + Tailwind + GSAP)
├── deploy/hostinger/               ← downloads host .htaccess
├── scripts/                        ← release notes + download bundle staging
├── supabase/                       ← database migrations
└── tickit_app/                     ← product and design references
```

## Releases and updates

Android builds are produced by the **Release APK** GitHub Actions workflow with
the EAS `production` profile. Releases are **manual only** — there is no build
on every push to `main`.

- Push a tag (`git tag v1.0.1 && git push origin v1.0.1`) or run the workflow
  manually and type the exact tag (`v1.0.1`, `v1.0.1-beta.1`, …).
- The workflow runs lint and tests first, checks that the tag matches
  `tickit/app.json`, builds the signed APK, writes the release notes, and
  attaches the APK to a GitHub Release.
- It also stages `latest.json` (version, versionCode, APK URL, SHA-256, notes)
  and uploads it with the APK to `https://downloads.ujjwalit.co.in/tickit/`.
- Each **stable** release publishes an Expo Updates bundle to the `production`
  channel, so installed builds receive JavaScript changes without reinstalling.
  Prerelease tags skip the production OTA. Settings → **Check for updates** runs
  an OTA check and, if a new native build exists, offers the APK download.

The public download page is `https://tickit.ujjwalit.co.in` (source in
[`website/`](website/), deployed by Netlify). Old APKs stay online at their
versioned URLs, so rolling back is a manifest edit.

See [`tickit/docs/OTA.md`](tickit/docs/OTA.md) for the full release and rollback
procedure, and [`SETUP.md`](SETUP.md) for secrets and hosting.

See [CONTRIBUTORS.md](CONTRIBUTORS.md) for the contributor list.

## License

Copyright (c) 2026 **Ujjwalit Technologies Private Limited**.

This project is licensed under the MIT License — see [LICENSE](LICENSE).

Third-party: the Expo app template is copyright © 650 Industries, Inc. (Expo), MIT licensed — see [`tickit/LICENSES/Expo-MIT.txt`](tickit/LICENSES/Expo-MIT.txt).
