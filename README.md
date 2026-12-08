# Tickit

Tickit is a calm, offline-first productivity app for people who move between personal and team work. It follows one simple loop:

**Capture → Triage → Plan → Focus → Finish → Learn**

A workspace is a separate place for a person or a team. Personal work stays private, team work is shared, and work moves between connected workspaces only through an explicit approval, rule, or shared item.

This repository holds everything for Tickit: the mobile app, the clickable prototype, and the design documents. Tickit is built by **Ujjwalit Technologies Pvt Ltd**.

## What is in this repository

| Folder | What it is |
| --- | --- |
| [`tickit/`](tickit/) | The **mobile app** built with Expo / React Native. All 19 screens exist as routes with wireframe styling. |
| [`tickit_app/`](tickit_app/) | The **product and design references**: clickable HTML prototype, original screen designs, workflow and backend documents, and design tokens. |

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

## Read the docs (start here)

- [`tickit/design.md`](tickit/design.md) — **Start here.** Tickit explained in very simple language, with a complete story of Ujjwal setting up a team and using every screen.
- [`tickit/README.md`](tickit/README.md) — how the app is built, the project structure, and the 19-screen route map.
- [`tickit_app/prototype/README.md`](tickit_app/prototype/README.md) — how to use the clickable prototype.
- [`tickit_app/prototype/WORKFLOW.md`](tickit_app/prototype/WORKFLOW.md) — the complete screen-by-screen workflow.
- [`tickit_app/prototype/BACKEND_WIRING.md`](tickit_app/prototype/BACKEND_WIRING.md) — how the UI will connect to a backend (API, data model, sync, permissions).
- [`tickit_app/warm_pill_productivity/DESIGN.md`](tickit_app/warm_pill_productivity/DESIGN.md) — future visual design tokens (not applied to the app yet).

The other folders in `tickit_app/` (for example `splash_welcome_to_tickit/`, `today_clean_timeline_hourly_tasks/`) hold the original screen designs (`code.html` and `screen.png`) used as references.

## Current status

Tickit is a **navigation and component scaffold**, not a finished product:

- all 19 screens exist as routes with working navigation;
- components and actions are labeled placeholders (`[COMPONENT]`, `[ACTION] ... placeholder`);
- wireframe-only styles (borders, padding, the yellow `+` button) are temporary and marked *remove before production*;
- there is no backend, login, saved data, or final visual design yet.

The prototype and the documents are the source of truth for how Tickit should behave.

## Repository layout

```text
.
├── README.md                       ← this file
├── LICENSE                         ← MIT license, Ujjwalit Technologies Private Limited
├── tickit/                         ← Expo mobile app
│   ├── design.md                   plain-language design and flow
│   ├── README.md                   app docs and screen map
│   ├── src/app/                    19 screens (Expo Router routes)
│   ├── src/components/             shared scaffold components
│   ├── src/styles/                 temporary wireframe styles
│   └── LICENSES/Expo-MIT.txt       Expo third-party attribution
└── tickit_app/                     ← product and design references
    ├── prototype/                  clickable HTML prototype + workflow/backend docs
    ├── warm_pill_productivity/     design tokens
    └── <screen folders>/           original screen designs (code.html, screen.png)
```

## Releases and updates

Android builds are produced by the `Release APK` GitHub Actions workflow using
the EAS `production` profile and published to **GitHub Releases**:

- Every push to `main` publishes an automatic **beta** APK as a prerelease with
  a unique tag such as `v1.0.0-beta.42`.
- Run the workflow manually and choose `full` to publish `v1.0.0`, or push a
  `v*` tag to release that exact tag.
- The signed `.apk` is attached to the release and the release body is generated
  from the commits since the previous tag.

Each release also publishes an Expo Updates bundle to the `production` branch,
so installed builds can pick up JavaScript changes without reinstalling. The app
checks Expo Updates on launch, and Settings includes a **Check for updates**
action for a manual OTA check.

See [CONTRIBUTORS.md](CONTRIBUTORS.md) for the contributor list.

## License

Copyright (c) 2026 **Ujjwalit Technologies Private Limited**.

This project is licensed under the MIT License — see [LICENSE](LICENSE).

Third-party: the Expo app template is copyright © 650 Industries, Inc. (Expo), MIT licensed — see [`tickit/LICENSES/Expo-MIT.txt`](tickit/LICENSES/Expo-MIT.txt).
