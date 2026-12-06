# Tickit — Screen-by-Screen Workflow

This document explains the prototype in plain language: what each screen is for, what you can tap, and what should happen when the real backend is connected.

The short version: Tickit moves work through one calm loop.

**Capture → Triage → Plan → Focus → Finish → Learn**

- **Capture** anything quickly before it disappears.
- **Triage** what arrives from people, approvals, and other workspaces.
- **Plan** the day in Today and Timeline.
- **Focus** on one task at a time.
- **Finish** by approving, publishing, and marking work done.
- **Learn** from streaks, goals, rules, and run history.

A **workspace** is a separate space for a person or team. Personal work stays private. Team work is shared. A connected workspace can hand work to another workspace, but only with permission and an audit trail.

The prototype uses sample data. Every button is clickable, but the data is not saved after a refresh. `BACKEND_WIRING.md` explains how to make it real.

---

## The 60-second tour

1. Open the app on the **Splash** screen. Tap **Start with a sample day**.
2. Sign in with Google or Apple. You land on **Today**.
3. Tap the workspace chip at the top to open **Workspace Switcher**. Choose Personal or a team.
4. Tap the amber **+** button. **Quick Add** opens. Add a task.
5. Tap **Tray** in the bottom dock. An urgent task is waiting.
6. Choose **Accept**, **Edit**, or **Ask**.
7. Open **Timeline** and see the day as blocks.
8. Open a task to reach **Task Focus**. Start a focus session.
9. In Tray, open the approval and read the **Note Editor**. Send it for review or approve it.
10. Open **Boards** to see notes, lists, and cards.
11. In **Me**, check your streak and daily goals.
12. Open **Rules & Automations** and pause a rule.
13. In Settings, open **Conflict Review** and choose which copy to keep.
14. Toggle offline in the toolbar and watch the saved-on-device badge.
15. Open **Search** from any header and find a task, note, person, or message.

---

## Screen map

| # | Screen | Route | Place in the loop | Built from |
| --- | --- | --- | --- | --- |
| 01 | Splash | `/` | Welcome | Custom redesign |
| 02 | Sign In | `/sign-in` | Enter | Original layout |
| 03 | Workspace Setup | `/workspace-setup` | Set up | Original layout |
| 04 | Today | `/(tabs)/today` | Plan | Original layout |
| 05 | Timeline | `/(tabs)/timeline` | Plan | Original layout |
| 06 | Incoming Tray | `/(tabs)/tray` | Triage | Original layout |
| 07 | Boards | `/(tabs)/boards` | Organize | Original layout |
| 08 | Task Focus | `/task-focus` | Focus | Original layout |
| 09 | Me | `/(tabs)/me` | Learn | Original layout |
| 10 | Quick Add | `/quick-add` | Capture | Added flow |
| 11 | Workspace Switcher | `/workspace-switcher` | Context | Added flow |
| 12 | Notifications | `/notifications` | Triage | Added TopSheet |
| 13 | Note Editor | `/note-editor` | Finish | Added flow |
| 14 | Channels & Threads | `/channels` | Communicate | Added flow |
| 15 | Rules & Automations | `/rules` | Automate | Added flow |
| 16 | Rule Setup | `/rule-setup` | Automate | Added sheet |
| 17 | Settings & Privacy | `/settings` | Control | Added flow |
| 18 | Conflict Review | `/conflict-review` | Repair | Added sheet |
| 19 | Search | `/search` | Find | Added sheet |

---

## 01 · Splash

**What it is for:** Set the tone and get into a sample day in one tap.

**You see:** The Tickit mark, the promise “Your day, already shaped,” a small preview of a real day, and a trust row: private by default, team-aware, offline-first.

**You can tap:**
- **Start with a sample day** → opens Sign In.
- **I already have an account** → opens Sign In.
- **Skip** → opens Sign In.

**What happens next:** Sign In. The splash is intentionally the only redesigned screen; the rest of the app uses the original Tickit layouts.

**Backend note:** No data is needed. If you want remote configuration, load a small bootstrap payload here: feature flags, app version, and whether sample content is available.

---

## 02 · Sign In

**What it is for:** Get into a workspace safely.

**You see:** Email and password, Google and Apple buttons, “Remember this device for 30 days,” a trust strip, and links to create an account or read the legal pages.

**You can tap:**
- **Continue with Google / Apple** → shows a short confirmation, then opens Today.
- **Sign In to Workspace** → shows a signing-in message, then opens Today.
- **Forgot?** → shows a reset message.
- **Create an account** → opens Workspace Setup.
- **Back arrow** → returns to Splash.
- **Privacy Policy / Terms of Service** → shows a message in the prototype; opens the legal page in the real app.

**What happens next:** Today. The real app should load the person's workspaces and last-used workspace after sign-in.

**Backend note:** Email/password login, OAuth, refresh tokens, device sessions, and “remember this device.” See the Auth section in `BACKEND_WIRING.md`.

---

## 03 · Workspace Setup

**What it is for:** Create the first workspace and choose a working rhythm.

**You see:** Two modes, **Solo Flow** and **Team Studio**, a short team invite block, and focus cadence options: 25m Classic, 45m Deep, 50m Flow.

**You can tap:**
- **Solo Flow / Team Studio** → selects the mode.
- **Invite row** → in the real app, opens the invite sheet.
- **Cadence options** → choose a default focus length.
- **Complete Setup & Enter** → creates the workspace and opens Today.
- **I'll configure this later** → opens Today without extra setup.
- **Back arrow** → returns to Sign In.

**What happens next:** Today, already seeded with sample content in the prototype.

**Backend note:** Create the workspace, add the owner as a member, save the focus preference, and optionally send invites. See Workspaces and Preferences in `BACKEND_WIRING.md`.

---

## 04 · Today

**What it is for:** See the shape of the day and decide what matters now.

**You see:** Workspace chip, notification bell, search, date strip, streak, “8 tasks aligned · 3 completed,” three summary cards (priority, deep work, done), today's timeline, and a floating focus capsule.

**You can tap:**
- **Workspace chip** → opens Workspace Switcher.
- **Bell** → opens Notifications.
- **Search** → opens Search.
- **Date pills** → change the visible day.
- **Task cards** → open Task Focus.
- **Mark Done** → shows a completion message.
- **Focus capsule** → opens Task Focus. The pause/play button stays with the timer.
- **Bottom dock** → Today, Timeline, Tray, Me.
- **Amber +** → opens Quick Add.

**What happens next:** Choosing a task opens its details and focus view. Completing a task should update Today, Timeline, the Tray source, and any linked board.

**Backend note:** Load `GET /today?date=...` and `GET /focus/current`. A completed task is a task update with an audit entry. If offline, the change waits in the outbox.

---

## 05 · Timeline

**What it is for:** Plan the day as time blocks instead of a long list.

**You see:** Day / Week / Month tabs, a date strip, time labels, colored work blocks, the current-time marker, the focus capsule, and the bottom dock.

**You can tap:**
- **Day / Week / Month** → switch the view.
- **Date pills** → move to another day.
- **A time block** → opens Task Focus.
- **Focus capsule** → opens Task Focus.
- **Bottom dock** → move between main screens.
- **Amber +** → opens Quick Add.

**What happens next:** A block opens the task behind it. Dragging or resizing a block in the real app should save a new start time and duration.

**Backend note:** Load `GET /timeline?from=...&to=...&view=...`. Save schedule changes with a task update. Keep the original time zone and the person's focus cadence.

---

## 06 · Incoming Tray

**What it is for:** Decide what to do with work that arrives from other people or workspaces.

**You see:** Incoming count, filters (All, Urgent, Needs Approval), an urgent task card from Marcus, an approval card from Client A to Ops B, and a detailed diff link.

**You can tap:**
- **All / Urgent / Needs Approval** → filter the tray.
- **Accept** → accepts the item, shows a confirmation, and moves it into the person's plan.
- **Edit** → opens Task Focus. This replaces the old “Snooze” action everywhere in triage. Snooze is gone.
- **Ask (speech bubble)** → opens Channels & Threads so the person can ask for details.
- **Preview document** → opens the Note Editor.
- **Approve & Publish** → approves and publishes, with a confirmation.
- **Request Changes** → opens the Note Editor to revise.
- **View Detailed Diff & Run Log** → opens Rules & Automations so the source and automation history stay visible.
- **Tray settings icon** → opens Settings & Privacy.
- **Bottom dock** → move between main screens.

**What happens next:** Accepting should create or update a task, keep the source link, and write an audit entry. Approving should update the approval and unlock the next step, such as a cross-workspace rule.

**Backend note:** Load `GET /tray`. Use explicit actions such as `POST /tasks/:id/accept` and `POST /approvals/:id/approve`. Never hide an item silently. “Edit” should open the task, not remove it from the tray.

---

## 07 · Boards

**What it is for:** See the same work as cards, a priority matrix, or notes.

**You see:** Search, filter, three views (Kanban, Eisenhower, List & Notes), a note card, a pinned memo, checklist items, and the bottom dock.

**You can tap:**
- **Kanban / Eisenhower / List & Notes** → switch board views.
- **Filter** → shows a filter message in the prototype.
- **New Card / Add** → opens Quick Add.
- **Expand Note** → opens the Note Editor.
- **Note and task cards** → open Task Focus where applicable.
- **Checklist circles** → toggle a checklist item.
- **Bottom dock** → move between main screens.

**What happens next:** A new card becomes a task. A note opens in the editor. Changes should appear on Today and Timeline if the task is scheduled there.

**Backend note:** Load `GET /boards/:id?view=...` and `GET /notes?workspaceId=...`. A card is a task with a board and column. A note is a separate object that can be converted or linked to tasks.

---

## 08 · Task Focus

**What it is for:** Give one task a calm, single-purpose space.

**You see:** Task title, urgent/design tags, time allocation, contributors, a focus timer, +5 Min, Pause, Skip, Start Focus Session, and collaborator work details.

**You can tap:**
- **Close** → returns to Today.
- **Binaural Flow (10Hz)** → toggles the focus sound.
- **+5 Min** → extends the session.
- **Pause / play** → pauses or resumes the timer.
- **Skip** → moves to the next focus interval.
- **Start Focus Session** → starts the timer and shows a confirmation.
- **Contributor rows** → expand assignment details.
- **bottom timer button** → shows the running timer message.

**What happens next:** Starting a session should create a focus record. Pausing, extending, or skipping should update it. Finishing a session should offer a short reflection and mark progress.

**Backend note:** Load `GET /tasks/:id` and `GET /focus/current`. Use `POST /focus/sessions` and update it with pause, resume, extend, skip, and finish actions. Keep the task, session, and audit entry consistent.

---

## 09 · Me

**What it is for:** See progress and control the account.

**You see:** Profile, workspace chips, active momentum, peak window, a weekly streak, daily focus goals, growth items, offline sync, privacy, export, app preferences, and log out.

**You can tap:**
- **Workspace chips** → opens Workspace Switcher.
- **Add workspace** → opens Workspace Switcher.
- **Profile settings** → opens Settings & Privacy.
- **Offline Sync & Local Storage** → opens Settings & Privacy.
- **Privacy & Data Controls** → opens Settings & Privacy.
- **Export Personal Archive** → shows an export message.
- **App Preferences & Haptics** → opens Settings & Privacy.
- **Log Out of Workspace** → returns to Splash.
- **Bottom dock** → move between main screens.
- **Amber +** → opens Quick Add.

**What happens next:** Settings and preferences live in one place. Logging out clears local session tokens; an optional local cache is not described as encrypted until encryption is implemented.

**Backend note:** Load `GET /me`, `GET /me/stats`, and `GET /me/goals`. Export and delete are asynchronous jobs. Stats should be computed from focus sessions and completed tasks, not stored as loose numbers.

---

## 10 · Quick Add

**What it is for:** Capture a task in a few seconds.

**You see:** A bottom sheet with a title, quick chips (Today, 30m, Important, Design Core), and a small summary of due date, focus length, and space.

**You can tap:**
- **Chips** → toggle quick attributes.
- **Add task** → shows “saved offline first, then synced” and closes the sheet.
- **Close / backdrop** → cancels.

**What happens next:** The new task should appear in Today immediately, even before the network answers.

**Backend note:** Create a local record first, add an outbox entry, and sync later. The server should accept a `clientMutationId` so a retry cannot create a duplicate. The task keeps its source: quick add, tray, note conversion, or rule.

---

## 11 · Workspace Switcher

**What it is for:** Move between personal and team contexts without mixing them up.

**You see:** Personal, Design Core, and Ops B, with role and privacy labels, plus Join workspace and Create space.

**You can tap:**
- **A workspace row** → selects it, updates the check mark, shows a confirmation, and closes.
- **Join workspace** → shows an invite-link message.
- **Create space** → shows a create-workspace message.
- **Close / backdrop** → returns to the screen underneath.

**What happens next:** The whole app should reload its data for the selected workspace. Personal work must never leak into a team view.

**Backend note:** Load `GET /workspaces`. The selected workspace can be remembered locally. Creating and joining are separate flows with invitations and role checks.

---

## 12 · Notifications

**What it is for:** Show only the things that need a person's attention.

**You see:** A top sheet with an assignment, an approval request, and a mention, each with a short reason and an action.

**You can tap:**
- **Mark all read** → clears the unread state.
- **Open** on an assignment → opens Tray.
- **Edit** on an assignment → opens Task Focus.
- **Approve** on an approval → shows an approved message.
- **Edit** on an approval → opens the Note Editor.
- **Open** on a mention → opens Channels & Threads.
- **Close / backdrop** → dismisses the sheet.

**What happens next:** A notification should deep-link to the exact object, not just the general screen. Reading it should update the unread count.

**Backend note:** Load `GET /notifications`, mark read with `PATCH /notifications/:id` or `POST /notifications/read-all`, and store push tokens per device. Respect quiet hours and per-workspace preferences.

---

## 13 · Note Editor

**What it is for:** Write a note, prepare an approval, and hand work to another workspace.

**You see:** Workspace note badge, draft state, saved-on-device badge, title, Markdown-lite content, checklist items, a “Convert to task” action, and an approval path: Draft → In review → Approved.

**You can tap:**
- **Back arrow** → returns to Boards.
- **Check button** → shows “note saved on this device.”
- **Convert to task** → shows a conversion message.
- **Send for review** → shows a sent-for-review message.
- **Approve note** → shows an approved message and explains that the rule will create the Ops B follow-up.
- **More menu** → opens note actions in the real app.

**What happens next:** The note is the source of truth for the approval. Approval should notify the other workspace and trigger any connected rule exactly once.

**Backend note:** Load and save notes with version numbers. Approval is a separate object with status, reviewer, comment, and timestamps. Conversion creates a task with a link back to the note. See Notes, Approvals, and Rules in `BACKEND_WIRING.md`.

---

## 14 · Channels & Threads

**What it is for:** Keep the conversation next to the work.

**You see:** Channel tabs for #design-sync, #ops-handoff, and Threads, messages from teammates, a focused thread card, and a reply box.

**You can tap:**
- **Channel tabs** → switch the visible conversation. Threads highlights the focused thread.
- **“3 replies”** → scrolls to the thread and highlights it.
- **Send** → shows a reply-sent message.
- **Bell** → opens Notifications.
- **Back arrow** → returns to Today.

**What happens next:** Messages and threads should arrive in real time. A mention should create a notification. An approval discussion should link back to the note.

**Backend note:** Load channels and messages with cursor pagination. Send messages through the API, then fan out to realtime clients. Keep thread parents and replies in one table or use a parent message id.

---

## 15 · Rules & Automations

**What it is for:** Let boring handoffs happen without hiding what happened.

**You see:** A quiet-automation banner, a cross-workspace rule (“Client A approval → create Ops B follow-up”), a workspace rule (“Urgent due-today → place in Today”), and run history.

**You can tap:**
- **Add (+)** → opens Rule Setup.
- **Edit rule** → opens Rule Setup.
- **Pause rule / Resume rule** → toggles the rule and updates its status pill. Run history stays visible.
- **Run history** → shows each run and its result in the real app.

**What happens next:** Pausing a rule should stop future runs but keep history. Every run needs an input, an output, a status, and an audit link.

**Backend note:** Load `GET /rules` and `GET /rules/:id/runs`. Pause with `POST /rules/:id/pause`. Run rules from background workers, never in the request that created the event. Enforce guardrails and idempotency.

---

## 16 · Rule Setup

**What it is for:** Build a safe handoff between workspaces.

**You see:** Trigger (“When this happens”), action (“Do this in Ops B”), field mapping, guardrails, and a Save button.

**You can tap:**
- **Save rule** → shows “Rule saved • enabled” and closes.
- **Close / backdrop** → cancels.

**What happens next:** The rule starts as enabled or paused depending on the person's choice. A test run should be available before saving in the real app.

**Backend note:** Validate that the person is an admin in both workspaces. Limit which fields can cross. Block rule loops. Write an audit entry in both workspaces. Provide a dry-run endpoint.

---

## 17 · Settings & Privacy

**What it is for:** Put the person in control of data, notifications, and sessions.

**You see:** Profile strip, privacy and consent toggles, data controls, workspace and session actions, and a legal note.

**You can tap:**
- **Push notifications** → toggles notifications and shows a message.
- **Analytics** → toggles anonymous analytics.
- **Offline sync** → toggles the local offline copy.
- **Export my data** → shows an export-started message.
- **Review a sync conflict** → opens Conflict Review.
- **Delete account** → starts the deletion flow with a confirmation.
- **Switch workspace** → opens Workspace Switcher.
- **Log out** → returns to Splash.
- **Back arrow** → returns to Me.

**What happens next:** Consent changes should be saved immediately and reflected in the backend. Deleting an account should be a delayed, reversible job, not an instant destructive action.

**Backend note:** Save preferences with `PATCH /me/preferences`. Export and delete are jobs with status. Logging out revokes the refresh token for that device. Keep the consent history.

---

## 18 · Conflict Review

**What it is for:** Fix the rare case where the same thing changed in two places.

**You see:** A clear explanation, the version on this device, the version from the workspace, and three choices.

**You can tap:**
- **Keep mine** → keeps the device version and closes.
- **Keep theirs** → keeps the workspace version and closes.
- **Keep both as separate notes** → preserves both and closes.
- **Close / backdrop** → leaves the conflict unresolved.

**What happens next:** The chosen version becomes the current one. If both are kept, the app creates a linked copy and marks the conflict resolved. Nothing is deleted without the person's choice.

**Backend note:** Conflicts are records, not error pages. Store local and server values, versions, and the resolution. Resolution must be idempotent and audited.

---

## 19 · Search

**What it is for:** Find anything without guessing which screen it lives on.

**You see:** A search field, type chips (All, Tasks, Notes, People, Messages), best matches, and an offline-index note.

**You can tap:**
- **Type** → filters the visible results immediately.
- **A type chip** → narrows results to tasks, notes, people, or messages.
- **A result** → opens the right screen, such as Task Focus, Note Editor, Channels, Me, or Tray.
- **Enter** → opens the first visible result.
- **Esc / Close / backdrop** → dismisses search.

**What happens next:** The same search should work offline using the local index, then refresh from the server when online.

**Backend note:** Search across tasks, notes, messages, and people, but always apply workspace permissions before returning results. Keep a local index for offline use.

---

## The most important flows, end to end

### A. Capture a thought while offline

1. Tap **+** on Today.
2. Type the task in Quick Add.
3. Tap **Add task**.
4. The task appears immediately and a “saved on this device, pending sync” state is shown.
5. When the connection returns, the outbox pushes the task once. A retry cannot create a duplicate.

### B. Triage something from another workspace

1. Open **Tray**.
2. Read the urgent card from Marcus.
3. Tap **Edit** to open the task and adjust it. (The old Snooze action is removed.)
4. Or tap **Accept** to bring it into Today.
5. The source link, workspace, and audit entry stay attached.

### C. Approve a note and hand it off

1. Open the approval card in **Tray**.
2. Tap **Preview document**.
3. Review the note in the **Note Editor**.
4. Tap **Send for review**, then **Approve note**.
5. A rule creates the Ops B follow-up once, with the mapped fields and source link.
6. Both workspaces show the run in their audit history.

### D. Resolve a two-device conflict

1. Both devices edit the same sentence while offline.
2. The next sync returns a conflict instead of overwriting silently.
3. The app shows **Conflict Review** and explains what changed.
4. Choose **Keep mine**, **Keep theirs**, or **Keep both**.
5. The resolution is saved and the conflict closes.

### E. Plan and focus

1. Review **Today** and the **Timeline**.
2. Open a task in **Task Focus**.
3. Start a session, pause if needed, extend by 5 minutes, or skip.
4. Completing the task updates Today, Timeline, and Boards.
5. **Me** updates the streak and daily goal progress.

---

## Rules the real app should keep

1. **Nothing disappears silently.** Accept, edit, archive, and complete are different actions with different results.
2. **Saved first, synced second.** Every tap works offline. The network is a background detail.
3. **One task, many views.** Today, Timeline, Tray, Boards, and Search all point at the same task record.
4. **Cross-workspace means explicit.** Work moves only through a visible rule, approval, or shared item, and always with permission and an audit trail.
5. **A conflict is a decision, not an error.** Keep both copies until the person chooses.
6. **Automation stays visible.** Show what ran, when, and in which workspace.
7. **Privacy is a setting, not a surprise.** Personal work stays private by default.

---

For the API, data model, sync protocol, permissions, and implementation order, read [BACKEND_WIRING.md](BACKEND_WIRING.md).
