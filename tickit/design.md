# Tickit design

This file explains Tickit in the simplest way possible. No prior knowledge is needed.

Tickit is made by **Ujjwalit Technologies Pvt Ltd**. The examples below use **Ujjwal** as the person using the app. Everything matches the current Expo app in `tickit/` and the working prototype in `tickit_app/prototype/`.

## The shortest explanation

Tickit helps you remember what to do, put it in order, do one thing at a time, and keep notes. It works for one person or a team.

The whole app follows one calm loop:

```text
Capture → Triage → Plan → Focus → Finish → Learn
```

That means:

- **Capture:** add a task, note, or message quickly.
- **Triage:** look at what arrived and decide what to do.
- **Plan:** put work on Today, Timeline, or Boards.
- **Focus:** open one task and work on it.
- **Finish:** mark it done, approve it, or send it for review.
- **Learn:** see your streak, goals, rules, and what happened.

## Simple words used in this document

- **App:** the Tickit program on a phone or computer.
- **Screen:** one page inside the app.
- **Route:** the link name for a screen, like `/today`.
- **Link:** a tappable text item that opens another screen.
- **User:** a person using Tickit. In the examples, this is **Ujjwal**.
- **Workspace:** a separate place for one person or a team.
  - **Personal:** private work only for you.
  - **Team workspace:** shared work. Example: **Design Core** or **Ops B**.
- **Today:** the main screen that shows your day.
- **Task:** one piece of work to do.
- **Note:** a written note. A note can become a task.
- **Tray:** a list of things that arrived and need a decision.
- **Approval:** someone asks you to check and say yes.
- **Focus session:** time set aside for one task.
- **Rule:** an automation that does a small handoff, like “when approved, make a follow-up in Ops B.”
- **Conflict:** the same thing was changed in two places. You choose which copy to keep.
- **Offline:** no internet. Tickit saves work on the device first and syncs later.
- **Main dock:** the main navigation at the bottom.
- **Component:** a part of a screen. In the current app, every component is shown as a `[COMPONENT]` label. Component slots have temporary dashed borders and padding; no final visual design has been added yet.

## First screen rule

There are two simple cases:

1. **Brand-new user:** the app first opens **Splash** (`/`). Then it goes to **Sign In**, then **Workspace Setup**, then **Today**.
2. **Ujjwal is already signed in and has set up his team:** when he opens the app, his first main screen is **Today** (`/today`).

The examples below use the second case when they say Ujjwal opens the app and sees Today.

## The main navigation

The five main screens are always available from the **MainNav** bottom dock on Today, Timeline, Tray, Boards, and Me:

```text
Today | Timeline | Tray | Boards | Me
```

The dock also has **Quick Add (+)**, which opens `/quick-add`.

On Today, Timeline, and Boards, the top has **TopBar**:

- **WorkspaceChip** opens **Workspace Switcher** (`/workspace-switcher`).
- **NotificationButton** (bell) opens **Notifications** (`/notifications`).
- **SearchButton** opens **Search** (`/search`).

Tray has its own **Tray settings** link to `/settings`. Channels has a bell link to `/notifications`. Settings returns to `/me`. Conflict Review returns to `/settings`. Search and Quick Add have a close/back link.

## Complete flow diagram

Simple route map:

```text
Splash /
  └─ Sign In /sign-in
       ├─ Today /today
       └─ Workspace Setup /workspace-setup → Today

Today /today
  ├─ Task Focus /task-focus
  ├─ Timeline /timeline
  ├─ Tray /tray
  ├─ Boards /boards
  ├─ Me /me
  ├─ Quick Add /quick-add
  ├─ Workspace Switcher /workspace-switcher
  ├─ Notifications /notifications
  └─ Search /search

Tray /tray
  ├─ Task Focus /task-focus
  ├─ Channels & Threads /channels
  ├─ Note Editor /note-editor
  ├─ Rules & Automations /rules
  └─ Settings & Privacy /settings

Boards /boards
  ├─ Note Editor /note-editor
  ├─ Task Focus /task-focus
  └─ Quick Add /quick-add

Note Editor /note-editor
  ├─ Task Focus /task-focus
  └─ Rules & Automations /rules

Channels & Threads /channels
  ├─ Notifications /notifications
  └─ Note Editor /note-editor

Rules & Automations /rules
  └─ Rule Setup /rule-setup

Settings & Privacy /settings
  ├─ Workspace Switcher /workspace-switcher
  ├─ Conflict Review /conflict-review
  └─ Splash /  (log out)

Me /me
  ├─ Workspace Switcher /workspace-switcher
  ├─ Settings & Privacy /settings
  └─ Splash /  (log out)

Search /search
  ├─ Task Focus /task-focus
  ├─ Note Editor /note-editor
  ├─ Me /me
  ├─ Channels & Threads /channels
  └─ Tray /tray
```

## Story: Ujjwal tries to set up a team

This is the full idea in plain language.

### 1. Ujjwal opens Tickit for the first time

Ujjwal installs Tickit and opens it.

Ujjwal sees **Splash**. It has:

- **SplashBrandMark:** the Tickit mark.
- **SplashPromise:** “Your day, already shaped.”
- **SampleDayPreview:** a small preview of a real day.
- **TrustRow:** private by default, team-aware, offline-first.
- **SplashActions:** main and secondary buttons.

Ujjwal can tap:

- **Start with a sample day** → **Sign In**.
- **I already have an account** → **Sign In**.
- **Skip** → **Sign In**.

### 2. Ujjwal signs in

Ujjwal sees **Sign In**. It has:

- **AuthForm:** email, password, and “remember this device for 30 days.”
- **SocialAuthButtons:** Continue with Google and Continue with Apple.
- **TrustStrip:** a short security note.
- **LegalLinks:** Privacy Policy and Terms of Service.

Ujjwal can tap:

- **Continue with Google** → **Today**.
- **Continue with Apple** → **Today**.
- **Sign In to Workspace** → **Today**.
- **Create an account** → **Workspace Setup**.
- **Forgot password** → **Reset Password** (emailed link) → **New Password** → **Sign In**.
- **Back** → **Splash**.

Because Ujjwal wants a team, he taps **Create an account**.

### 3. Ujjwal creates a team workspace

Ujjwal sees **Workspace Setup**. It has:

- **SetupModeSelector:** **Solo Flow** or **Team Studio**.
- **TeamInviteRow:** invite teammates.
- **FocusCadenceSelector:** **25m Classic**, **45m Deep**, or **50m Flow**.
- **SetupActions:** finish setup or skip setup for now.

Ujjwal does this:

1. Chooses **Team Studio**.
2. Adds teammates in **TeamInviteRow**.
3. Chooses **50m Flow**.
4. Taps **Complete Setup & Enter**.

Ujjwal lands on **Today**. In the current blank scaffold, selecting the mode, inviting teammates, and choosing cadence are marked as future components/actions; real saving is not wired yet. If he taps **I'll configure this later**, he also goes to Today.

### 4. Ujjwal opens the app again and sees Today first

Ujjwal is already signed in and his team workspace is set up. When he opens Tickit, the first main screen is **Today** (`/today`).

Ujjwal sees **Today**. It has:

- **TopBar:** WorkspaceChip, NotificationButton, SearchButton.
- **DateStrip:** day pills for the visible day.
- **MomentumSummary:** weekly streak, “8 tasks aligned,” “3 completed.”
- **DaySummaryCards:** priority, deep work, done.
- **TodayTaskList:** task cards for the selected day.
- **FocusCapsule:** opens Task Focus.
- **MainNav:** Today, Timeline, Tray, Boards, Me, Quick Add.

Ujjwal can tap:

- **Workspace chip** → **Workspace Switcher**.
- **Bell** → **Notifications**.
- **Search** → **Search**.
- **Date pills** → change visible day.
- **Task card** → **Task Focus**.
- **Mark Done** → mark complete. (Placeholder in the current scaffold.)
- **FocusCapsule** → **Task Focus**.
- **Quick Add (+)** → **Quick Add**.
- **Timeline**, **Tray**, **Boards**, **Me** → move around the app.

### 5. Ujjwal chooses his team workspace

Ujjwal taps the **workspace chip**. Ujjwal sees **Workspace Switcher**. It has:

- **WorkspaceList:** Personal, Design Core, Ops B, with role and privacy labels.
- **WorkspaceRow:** one row per workspace with a check mark.
- **JoinWorkspaceLink:** join with an invite link.
- **CreateWorkspaceLink:** create another space.

Ujjwal taps **Design Core**, his team workspace. The app should reload data for that workspace. Personal work must not leak into a team view. In the current scaffold, selecting a workspace returns to Today; real data reload is not wired yet.

### 6. Ujjwal checks what needs attention

Ujjwal taps the **bell**. Ujjwal sees **Notifications**. It has:

- **NotificationsTopSheet:** a top sheet with **Mark all read**.
- **AssignmentNotification:** “Open” and “Edit” actions.
- **ApprovalNotification:** “Approve” and “Edit” actions.
- **MentionNotification:** “Open” action.

Ujjwal can tap:

- **Open assignment** → **Tray**.
- **Edit assignment** → **Task Focus**.
- **Approve approval** → approve. (Placeholder in the current scaffold.)
- **Edit approval** → **Note Editor**.
- **Open mention** → **Channels & Threads**.
- **Mark all read** → clear unread. (Placeholder in the current scaffold.)
- **Close / backdrop** → return to Today.

### 7. Ujjwal adds a task quickly

Ujjwal taps **+**. Ujjwal sees **Quick Add**. It has:

- **QuickAddSheet:** a bottom sheet.
- **QuickAddTitleField:** type a title.
- **QuickAttributeChips:** Today, 30m, Important, Design Core.
- **QuickAddSummary:** due date, focus length, and space.
- **AddTaskButton:** save.

Ujjwal types a task, picks **Today**, picks **30m**, picks **Design Core**, and taps **Add task**. The new task should appear in Today immediately, even offline, and sync later. In the current scaffold, **Add task** returns to Today; saving is not wired yet.

### 8. Ujjwal triages incoming work

Ujjwal taps **Tray**. Ujjwal sees **Incoming Tray**. It has:

- **TrayHeader:** incoming count and tray settings.
- **TrayFilters:** All, Urgent, Needs Approval.
- **UrgentTaskCard:** urgent task from Marcus.
- **ApprovalCard:** approval from Client A to Ops B.
- **DetailedDiffLink:** source and automation history.

Ujjwal can tap:

- **Accept** → add the item to his plan. (Placeholder in the current scaffold.)
- **Edit** → **Task Focus**. There is no Snooze action.
- **Ask** → **Channels & Threads**.
- **Preview document** → **Note Editor**.
- **Approve & Publish** → approve and publish. (Placeholder in the current scaffold.)
- **Request Changes** → **Note Editor**.
- **View Detailed Diff & Run Log** → **Rules & Automations**.
- **Tray settings** → **Settings & Privacy**.

### 9. Ujjwal asks a teammate

Ujjwal taps **Ask** or opens **Channels & Threads**. Ujjwal sees **Channels & Threads**. It has:

- **ChannelTabs:** #design-sync, #ops-handoff, Threads.
- **MessageList:** messages from teammates.
- **ThreadCard:** focused thread with replies.
- **ReplyComposer:** reply box and send action.

Ujjwal can switch channels, open a thread, read replies, send a reply, open **Notifications**, open a linked approval note, or go back to Today. In the current scaffold, sending a reply is a placeholder.

### 10. Ujjwal approves a note

Ujjwal taps **Preview document**. Ujjwal sees **Note Editor**. It has:

- **NoteWorkspaceBadge:** which workspace owns the note.
- **NoteStatusBadges:** Draft and saved-on-device states.
- **NoteTitleField:** note title.
- **NoteContentEditor:** simple Markdown-lite content.
- **NoteChecklist:** checklist items.
- **ConvertToTaskAction:** turn note into a task.
- **ApprovalPath:** Draft → In review → Approved.
- **NoteActionsMenu:** more note actions.

Ujjwal can tap:

- **Convert to task** → **Task Focus**.
- **Send for review** → send for review. (Placeholder in the current scaffold.)
- **Approve note** → **Rules & Automations**, because approval can trigger a rule.
- **Back to Tray** → return to the approval source.
- **Back** → **Boards**.

### 11. Ujjwal checks automation

Ujjwal sees **Rules & Automations**. It has:

- **AutomationBanner:** explains quiet automation.
- **CrossWorkspaceRuleCard:** example “Client A approval → create Ops B follow-up.”
- **WorkspaceRuleCard:** example “Urgent due-today → place in Today.”
- **RuleRunHistory:** every run, its result, and an audit link.
- **AddRuleButton:** opens Rule Setup.

Ujjwal can tap:

- **Add rule** → **Rule Setup**.
- **Edit rule** → **Rule Setup**.
- **Pause rule / Resume rule** → stop or restart future runs. History stays visible. (Placeholder in the current scaffold.)
- **View run history** → see each run. (Placeholder in the current scaffold.)

### 12. Ujjwal creates a safe rule

Ujjwal sees **Rule Setup**. It has:

- **RuleTriggerSection:** “When this happens.”
- **RuleActionSection:** “Do this in Ops B.”
- **FieldMappingSection:** which fields can cross workspaces.
- **RuleGuardrailsSection:** permissions, limits, loop protection.
- **SaveRuleButton:** save the rule.

Ujjwal taps **Save rule** and returns to **Rules & Automations**. Real saving is not wired yet.

### 13. Ujjwal works on one task

Ujjwal opens a task. Ujjwal sees **Task Focus**. It has:

- **TaskHeader:** title and close action.
- **TaskTags:** urgent, design, or other tags.
- **TaskTimeAllocation:** planned time.
- **ContributorList:** people working on it.
- **FocusTimer:** countdown and session state.
- **FocusControls:** +5 Min, Pause / Play, Skip.
- **BinauralFlowToggle:** Binaural Flow (10Hz).
- **StartFocusSessionButton:** start a focus session.
- **CollaboratorWorkDetails:** what collaborators are doing.

Ujjwal can close back to Today, start a session, pause, extend by 5 minutes, or skip. Finishing should update Today, Timeline, Boards, and progress on Me. In the current scaffold, session controls are labels/placeholders.

### 14. Ujjwal plans the day

Ujjwal taps **Timeline**. Ujjwal sees **Timeline**. It has:

- **TopBar:** workspace chip, bell, search.
- **TimelineViewSwitcher:** Day, Week, Month.
- **DateStrip:** move to another day.
- **TimeGrid:** time labels and grid.
- **WorkBlocks:** scheduled work blocks.
- **CurrentTimeMarker:** shows now.
- **FocusCapsule:** opens Task Focus.
- **MainNav:** main dock.

Ujjwal can open a block, open focus, move dates, switch views, or go to another main screen. Dragging or resizing a block should save a new start time and duration in the real app.

### 15. Ujjwal sees the same work in different views

Ujjwal taps **Boards**. Ujjwal sees **Boards**. It has:

- **TopBar:** workspace chip, bell, search.
- **BoardFilters:** filter and sort.
- **BoardViewSwitcher:** Kanban, Eisenhower, List & Notes.
- **KanbanColumn:** cards in columns.
- **EisenhowerMatrix:** priority matrix.
- **NotesList:** notes and pinned memo.
- **ChecklistItem:** toggle checklist items.
- **NewCardButton:** create a new card through Quick Add.
- **MainNav:** main dock.

Ujjwal can switch views, filter, open a task, open a note, create a card, or search. One task can appear in Today, Timeline, Tray, Boards, and Search.

### 16. Ujjwal checks himself

Ujjwal taps **Me**. Ujjwal sees **Me**. It has:

- **ProfileHeader:** profile and account.
- **WorkspaceChips:** Personal, Design Core, Ops B, add workspace.
- **MomentumCard:** active momentum and peak window.
- **WeeklyStreak:** this week's streak.
- **DailyFocusGoals:** focus goal progress.
- **GrowthItems:** growth and habits.
- **OfflineSyncCard:** offline sync and local storage.
- **PrivacyVaultCard:** privacy and zero-knowledge vault.
- **AppPreferencesRow:** app preferences and haptics.
- **LogoutAction:** log out.
- **MainNav:** main dock.

Ujjwal can open Workspace Switcher, open Settings & Privacy, export his archive, or log out. Export is a placeholder in the current scaffold. Logging out returns to Splash.

### 17. Ujjwal changes settings

Ujjwal sees **Settings & Privacy**. It has:

- **SettingsProfileStrip:** profile and workspace summary.
- **NotificationToggles:** push notifications and quiet hours.
- **PrivacyToggles:** analytics and consent.
- **OfflineSyncToggle:** encrypted local copy.
- **DataControls:** export my data and delete account.
- **WorkspaceSessionActions:** switch workspace and log out.
- **LegalNote:** privacy and consent explanation.

Ujjwal can review a sync conflict, switch workspace, log out, export data, or delete account. In the current scaffold, export/delete are placeholders. Consent changes should save immediately in the real app. Delete account should be a delayed, reversible job, not instant destruction.

### 18. Ujjwal fixes a conflict

Sometimes Ujjwal edits the same note on his phone and on the team workspace. Ujjwal sees **Conflict Review**. It has:

- **ConflictExplanation:** what changed and where.
- **DeviceVersionPanel:** version on this device.
- **WorkspaceVersionPanel:** version from the workspace.
- **ConflictResolutionActions:** Keep mine, Keep theirs, Keep both.

Ujjwal can tap:

- **Keep mine** → keep the device version.
- **Keep theirs** → keep the workspace version.
- **Keep both as separate notes** → preserve both.
- **Close / backdrop** → leave it unresolved.

A conflict is a decision, not an error. Nothing is deleted without Ujjwal's choice.

### 19. Ujjwal searches

Ujjwal taps **Search**. Ujjwal sees **Search**. It has:

- **SearchField:** type to filter immediately.
- **SearchTypeChips:** All, Tasks, Notes, People, Messages.
- **SearchResults:** best matches.
- **OfflineIndexNote:** search also works from a local index when offline.

Ujjwal can open a task, note, person, message, or tray item. In the current scaffold, real search indexing is not wired yet.

## The 19 screens, in order

| # | Screen | Route | What it is for |
| --- | --- | --- | --- |
| 01 | Splash | `/` | Welcome. Start a sample day. |
| 02 | Sign In | `/sign-in` | Sign in safely. |
| 03 | Workspace Setup | `/workspace-setup` | Create first workspace. Choose solo/team. Choose focus length. |
| 04 | Today | `/today` | See the shape of the day. Decide what matters now. |
| 05 | Timeline | `/timeline` | Plan the day as time blocks. |
| 06 | Incoming Tray | `/tray` | Triage incoming work. |
| 07 | Boards | `/boards` | See work as cards, matrix, notes. |
| 08 | Task Focus | `/task-focus` | Work on one task calmly. |
| 09 | Me | `/me` | See progress and control account. |
| 10 | Quick Add | `/quick-add` | Capture a task in seconds. |
| 11 | Workspace Switcher | `/workspace-switcher` | Switch personal/team context. |
| 12 | Notifications | `/notifications` | Show things needing attention. |
| 13 | Note Editor | `/note-editor` | Write notes, approve, hand off. |
| 14 | Channels & Threads | `/channels` | Talk next to the work. |
| 15 | Rules & Automations | `/rules` | See safe automations. |
| 16 | Rule Setup | `/rule-setup` | Build a safe handoff. |
| 17 | Settings & Privacy | `/settings` | Control data, notifications, sessions. |
| 18 | Conflict Review | `/conflict-review` | Choose which copy to keep. |
| 19 | Search | `/search` | Find anything. |

## What the current app does

- Uses Expo Router.
- Uses plain links.
- Uses plain `[COMPONENT]` text labels for component slots.
- Uses a shared **Screen** scaffold with temporary wireframe scroll, padding, and border styling.
- Uses **MainNav** on the five main screens.
- Uses **TopBar** on Today, Timeline, and Boards.
- Uses **QuickAddButton**, **WorkspaceChip**, **NotificationButton**, **SearchButton**, and **FocusCapsule**.
- Uses `StyleSheet` only for temporary wireframe styling in `src/styles/wireframe.js`, marked **remove before production**.
- Component slots have dashed borders and padding.
- Action buttons have borders and padding.
- The `+` **QuickAddButton** is larger and temporarily yellow.
- Has no final visual design, production colors, fonts, or icons yet.
- Has no real backend, login, saved data, offline sync, chat, search index, notifications, or rules execution yet.
- Marks future real actions as `[ACTION] ... — placeholder` or `(placeholder in the current scaffold)`.
- Keeps prototype and documentation files outside `tickit/`.

## Accuracy notes

- In the app, routes use normal slashes like `/today`. In the original web prototype, screens use hashes like `#today`. The screen names are the same.
- The original prototype uses `#chat`; the Expo app uses `/channels`.
- The original prototype used `#splash`; the Expo app uses `/`.
- **Snooze has been removed.** Tray **Edit** opens Task Focus.
- The main navigation has **Today**, **Timeline**, **Tray**, **Boards**, and **Me**.
- A **note** and a **task** are different. A note can be converted into a task.
- **Personal** work is private. **Team** work is shared only inside a workspace.
- **Offline-first** means save on the device first, sync later, never lose work silently.
- **Conflict Review** keeps both copies until Ujjwal chooses.

## Where to read more

This file is the simple product-flow version. It does not replace deeper docs:

- `../tickit_app/prototype/WORKFLOW.md` — full screen-by-screen workflow.
- `../tickit_app/prototype/BACKEND_WIRING.md` — API, data model, sync, permissions.
- `../tickit_app/prototype/README.md` — prototype overview and screen inventory.
- `../tickit_app/prototype/index.html` — working visual prototype.
- `../tickit_app/warm_pill_productivity/DESIGN.md` — future visual design tokens. Not applied in this app yet.
- `README.md` in this folder — how to run the Expo app.
