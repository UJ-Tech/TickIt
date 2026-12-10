# Tickit

Tickit is a calm, offline-first productivity app for people who move between personal and team work. It follows one loop:

**Capture → Triage → Plan → Focus → Finish → Learn**

A workspace is a separate space for a person or a team. Personal work stays private. Team work is shared. Work can move between connected workspaces only through an explicit approval, rule, or shared item, with permission and an audit trail.

This repository is the Expo app being built for **Ujjwalit Technologies Pvt Ltd**.

## Current status

The app runs on real data. Every screen is designed and wired to the Express API in `backend/`; there is no wireframe layer left.

- **Auth:** email/password, Google OAuth, forgot/reset password, change password, sign-out, 14-day account deletion, personal archive export.
- **Tasks:** capture (Quick Add), a date/time sheet, repeats (once, daily, weekdays, weekly), edit, complete, carry-over, tray triage, search.
- **Planning:** Today, Timeline (day/week/month), Boards with column moves, notes, channels.
- **Team:** workspaces, invites, member directory, assignees, task comments, approvals, synced conflicts.
- **Offline:** optimistic writes with a persisted outbox, pull-based change feed, conflict review, and a date-stable local cache.
- **Focus:** timer with workspace cadence, focus-session history, streak and daily goal from logged sessions.
- **Platform:** push registration, device-local task reminders, OTA updates through `expo-updates`.

The product behaviour lives in the prototype and workflow documents under `tickit_app/prototype/`; where they disagree with what is buildable, the code follows the audit rather than the document (for example, there is no client-side encryption claim).

## Run the app

```powershell
cd tickit
npm install
npm start
```

Then press `a` for Android, `i` for iOS, or scan the QR code with Expo Go. You can also use:

```powershell
npm run android
npm run ios
npm run web
npm run lint
npm test
```

Lint and Jest must both pass before a change is done; CI runs the same commands
plus `backend/npm test` and a web export.

Web preview is supported by the installed `react-dom` and `react-native-web` packages.

The app uses **Expo SDK 58**, **React Native**, and **Expo Router**. Package entry is `expo-router/entry`, the URL scheme is `com.tickit.app`, and the API base comes from `EXPO_PUBLIC_API_URL` (see `.env.example`).

## Project structure

```text
tickit/
  src/
    app/                 Expo Router screens
      (tabs)/            Today, Timeline, Tray, Boards, Me
      auth/callback.js   Google OAuth return
      quick-add.js       Capture sheet
      task-edit.js       Edit sheet
      task-focus.js      Timer, subtasks, team comments
      note-editor.js     Notes and checklists
      boards / channels / rules / settings / conflict-review / search …
      _layout.js         Root Stack, auth gate, splash
    api/                 client.js (fetch, 401 refresh, 429 backoff) + session.js
    store/               tasks, sync, workspace, members, session, focus,
                         preferences, profile, push, reminders, notifications
    data/                calendar (day ordinals), recurrence, boards, permissions
    components/warm/     Design-system components (DateCarousel, DateTimeSheet…)
    theme/               tokens and accent
    __tests__/           Jest suites (flows, date model, API retry, team screen)
  app.json
  eas.json
  jest.setup.js
```

Route files only compose the scaffold. Reusable interface pieces belong in `src/components`; state, hooks, API clients, and data models should also live outside `src/app` when they are added.

## Screen map

| # | Screen | Route | Main navigation |
| --- | --- | --- | --- |
| 01 | Splash | `/` | No |
| 02 | Sign In | `/sign-in` | No |
| 03 | Workspace Setup | `/workspace-setup` | No |
| 04 | Today | `/today` | Yes |
| 05 | Timeline | `/timeline` | Yes |
| 06 | Incoming Tray | `/tray` | Yes |
| 07 | Boards | `/boards` | Yes |
| 08 | Task Focus | `/task-focus` | No |
| 09 | Me | `/me` | Yes |
| 10 | Quick Add | `/quick-add` | No |
| 11 | Workspace Switcher | `/workspace-switcher` | No |
| 12 | Notifications | `/notifications` | No |
| 13 | Note Editor | `/note-editor` | No |
| 14 | Channels & Threads | `/channels` | No |
| 15 | Rules & Automations | `/rules` | No |
| 16 | Rule Setup | `/rule-setup` | No |
| 17 | Settings & Privacy | `/settings` | No |
| 18 | Conflict Review | `/conflict-review` | No |
| 19 | Search | `/search` | No |

The five main screens share `MainNav`: Today, Timeline, Tray, Boards, and Me. Quick Add is available from that dock. Secondary screens have their own close or back links so every flow can be exercised.

## What is not built yet

- Drag-to-reschedule on the Timeline (every time change goes through the edit sheet).
- Realtime updates; the app pulls changes on launch, resume and manual retry.
- Notes/boards/approvals in the change feed (only tasks are merged).
- Rules dry-run and a background worker; a rule run executes inside the request.
- Crash reporting; production failures are not shipped anywhere yet.

Operational prerequisites before a public release are covered in the root
[`SETUP.md`](../SETUP.md): deploy `backend/`, set `EXPO_PUBLIC_API_URL` per EAS
profile, create the downloads host, and let the scheduled GitHub workflows run
the account-deletion worker and keep the free Render service warm. Release and
OTA details live in [`docs/OTA.md`](docs/OTA.md).

## Design and product references

This app has a simple plain-language design and flow in [design.md](design.md).

The prototype and its documentation live outside this app folder:

- [Prototype overview and screen inventory](../tickit_app/prototype/README.md)
- [Screen-by-screen workflow](../tickit_app/prototype/WORKFLOW.md)
- [Backend, API, data, and sync wiring](../tickit_app/prototype/BACKEND_WIRING.md)
- [Working visual prototype](../tickit_app/prototype/index.html)
- [Warm Pill Productivity design tokens](../tickit_app/warm_pill_productivity/DESIGN.md)

The original screen references are in the sibling folders under `tickit_app/`. Keep product and design documents there; keep application code in `tickit/`.

## Next steps

1. Finish crash reporting, Timeline drag-to-reschedule, and broader conflict-feed
   coverage.
2. Continue shipping JavaScript changes over OTA; see
   [`docs/OTA.md`](docs/OTA.md) for the checklist.
3. Follow the launch checklist in [`SETUP.md`](../SETUP.md) before flipping the
   repository private.
