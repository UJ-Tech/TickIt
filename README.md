# Tickit

Tickit is a calm, offline-first productivity app for people who move between personal and team work. It follows one loop:

**Capture → Triage → Plan → Focus → Finish → Learn**

A workspace is a separate space for a person or a team. Personal work stays private. Team work is shared. Work can move between connected workspaces only through an explicit approval, rule, or shared item, with permission and an audit trail.

This repository is the Expo app being built for **Ujjwalit Technologies Pvt Ltd**.

## Current status

This is a **navigation and component scaffold**, not a finished UI.

- All 19 screens exist as Expo Router routes.
- Navigation between screens is wired with plain `Link`s and text actions.
- Every screen lists its future components in order with `[COMPONENT]` labels.
- Actions that need real behavior are marked `[ACTION] ... - placeholder`.
- There is no final visual design, theme, animation, state, or backend wiring yet.
- A temporary **wireframe-only** style layer is applied so content is not cut off, component slots have dashed borders, action buttons have borders and padding, and the `+` Quick Add button is larger and yellow. See `src/styles/wireframe.js`; comments mark it for removal before production.

The complete product behavior lives in the prototype and workflow documents. Those documents, not this scaffold, are the source of truth for how Tickit should work.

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
```

Web preview is supported by the installed `react-dom` and `react-native-web` packages.

The app uses **Expo SDK 58**, **React Native**, and **Expo Router**. Package entry is `expo-router/entry`, and the URL scheme is `tickit`.

## Project structure

```text
tickit/
  src/
    app/                  Expo Router screens (one file per route)
      _layout.js          Headerless root Stack
      index.js            Splash
      sign-in.js
      workspace-setup.js
      today.js
      timeline.js
      tray.js
      boards.js
      task-focus.js
      me.js
      quick-add.js
      workspace-switcher.js
      notifications.js
      note-editor.js
      channels.js
      rules.js
      rule-setup.js
      settings.js
      conflict-review.js
      search.js
    components/
      Screen.js           Shared blank screen scaffold
      ComponentSlot.js    Ordered [COMPONENT] label
      MainNav.js          Today / Timeline / Tray / Boards / Me links
      TopBar.js           Workspace chip, notifications, search
      WorkspaceChip.js
      NotificationButton.js
      SearchButton.js
      QuickAddButton.js
      FocusCapsule.js
      ActionLink.js
      ActionText.js
    styles/
      wireframe.js      Wireframe-only temporary styles; remove before production
  app.json
  package.json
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

## What is intentionally not here

This scaffold does not include:

- final visual design, production colors, typography, or icons;
- state management or persisted sample data;
- authentication, workspace permissions, or sync;
- API clients, local database, outbox, or conflict handling;
- notifications, realtime chat, search indexing, or rules execution;
- tests or production build configuration.

Those layers should be added after the screen structure and visual design are agreed on.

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

1. Agree on the visual direction and apply the Warm Pill Productivity tokens.
2. Replace the blank `Screen` composition with designed screen layouts while keeping the route map.
3. Add local-first state, seed data, and navigation context such as the selected workspace.
4. Wire the flows in `BACKEND_WIRING.md` once the backend contract is ready.
