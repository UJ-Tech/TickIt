import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

import {
  createTask,
  deleteTask as deleteRemoteTask,
  fetchTasks,
  updateTask as patchRemoteTask,
} from '../api/client';
import { getAccessToken } from '../api/session';
import {
  daysBetweenKeys,
  isDoneStatus,
  MAX_ORDINAL,
  ordinalForDate,
  ordinalToDateInfo,
  SEED_TASKS,
  TODAY_ORDINAL,
  todayKey,
} from '../data/tasks';
import {
  nextRecurrenceOrdinal,
  normalizeRecurrence,
  recurrenceLabel,
} from '../data/recurrence';
import { uuidv4 } from '../utils/ids';
import { getPreferencesSnapshot } from './preferences';
import { cancelTaskReminder } from './reminders';
import { enqueueSyncOperation, registerSyncTaskHandlers, syncNow } from './sync';
import { getWorkspaceSnapshot } from './workspace';

/**
 * Task store.
 *
 * Tasks come from the backend (`/api/workspaces/:id/tasks`) when a session and
 * workspace are available, and fall back to the seeded demo data otherwise.
 * Mutations are optimistic: the UI updates immediately, then the change is
 * persisted. Server failures keep the local change and flip the sync pill to
 * "Offline".
 */

const TASKS_CACHE_KEY = 'tickit.tasks.v1';
const LEGACY_TASKS_CACHE_KEY = 'tickit.tasks.cache.v1';

const cloneTask = (task) => ({ ...task, source: task.source || 'demo' });

async function readTaskCache(workspaceId) {
  // "Encrypted offline copy" off means the device keeps no local task copy.
  if (getPreferencesSnapshot().offline === false) return null;

  try {
    const raw =
      (await AsyncStorage.getItem(TASKS_CACHE_KEY)) ??
      (await AsyncStorage.getItem(LEGACY_TASKS_CACHE_KEY));
    if (!raw) return null;

    const cached = JSON.parse(raw);
    if (cached?.workspaceId !== workspaceId || !Array.isArray(cached.tasks)) {
      return null;
    }

    // Cache ordinals are relative to the day they were written. Slide them onto
    // today, or an offline launch the next morning shows yesterday's plan.
    const shift = cached.anchor
      ? daysBetweenKeys(cached.anchor, todayKey())
      : 0;

    return cached.tasks.map((task) => ({
      ...(shift ? rebaseTask(task, shift) : task),
      source: task.source || 'remote',
    }));
  } catch {
    return null;
  }
}

function saveTaskCache(workspaceId, tasks) {
  if (!workspaceId || getPreferencesSnapshot().offline === false) return;

  AsyncStorage.setItem(
    TASKS_CACHE_KEY,
    JSON.stringify({ workspaceId, anchor: todayKey(), tasks }),
  ).catch(() => {});
}

let state = {
  tasks: SEED_TASKS.map(cloneTask),
  ready: false,
  syncState: 'idle', // idle | syncing | synced | offline
  pending: {},
  lastSyncedAt: null,
  source: 'demo', // demo | remote
  workspaceId: null,
};

const listeners = new Set();

function emit() {
  for (const listener of listeners) listener();
}

function setState(patch) {
  state = { ...state, ...patch };
  emit();
}

export function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getSnapshot() {
  return state;
}

export function useTasks() {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

/** Drop account-scoped tasks when signing out or switching to demo. */
export function resetTasks() {
  setState({
    tasks: SEED_TASKS.map(cloneTask),
    ready: false,
    syncState: 'idle',
    pending: {},
    lastSyncedAt: null,
    source: 'demo',
    workspaceId: null,
  });
  AsyncStorage.removeItem(TASKS_CACHE_KEY).catch(() => {});
  AsyncStorage.removeItem(LEGACY_TASKS_CACHE_KEY).catch(() => {});
}

/**
 * Slide one task's day ordinal after the calendar anchor moves.
 *
 * Ordinals are relative to "today", so when the real day advances every stored
 * ordinal moves back by the same amount. Clamped to the window so a long
 * absence keeps the task reachable instead of dropping it off the grid.
 */
export function rebaseTask(task, shift) {
  if (!task || !shift || task.ordinal == null) return task;

  return {
    ...task,
    ordinal: Math.min(MAX_ORDINAL, Math.max(0, task.ordinal - shift)),
  };
}

/**
 * Apply a midnight rollover to the task store.
 *
 * Seeded demo rows are fixtures written as "today", so they are re-anchored
 * rather than slid into the past; real tasks slide with the calendar.
 */
export function handleDayRollover(shift) {
  if (!shift) return state;

  const seeds = new Map(SEED_TASKS.map((task) => [task.id, task]));

  const tasks = state.tasks.map((task) => {
    const seed = task.source === 'remote' ? null : seeds.get(task.id);
    return seed ? cloneTask(seed) : rebaseTask(task, shift);
  });

  setState({ tasks });
  saveTaskCache(state.workspaceId, tasks);
  return state;
}

/* ------------------------------------------------------------- Server mapping */

const STATUS_FROM_REMOTE = {
  inbox: 'draft',
  todo: 'scheduled',
  in_progress: 'joined',
  done: 'done',
  archived: 'done',
};

function toRemoteStatus(status) {
  if (status === 'done' || status === 'approved') return 'done';
  if (status === 'joined') return 'in_progress';
  return 'todo';
}

const pad = (value) => String(value).padStart(2, '0');

function formatTime(date) {
  if (!date || Number.isNaN(date.getTime())) return 'Anytime';
  let hours = date.getHours();
  const minutes = pad(date.getMinutes());
  const suffix = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12 || 12;
  return `${pad(hours)}:${minutes} ${suffix}`;
}

export function mapRemoteTask(task, workspaceName) {
  const due = task.due_at ? new Date(task.due_at) : null;
  const validDue = Boolean(due) && !Number.isNaN(due.getTime());
  const startMinutes = validDue ? due.getHours() * 60 + due.getMinutes() : 540;
  const deepMinutes = task.duration_minutes || 30;
  const end = validDue ? new Date(due.getTime() + deepMinutes * 60 * 1000) : null;
  const priority = task.priority || 'medium';
  const kind = task.kind || 'focus';
  const metadata = task.metadata && typeof task.metadata === 'object' ? task.metadata : {};
  const recurrence = normalizeRecurrence(metadata.recurrence);
  const repeatLabel = recurrenceLabel(recurrence);

  return {
    id: task.id,
    version: task.version ?? 1,
    source: 'remote',
    // A task with no due date is genuinely unscheduled. Pinning it to 9:00 AM
    // today was inventing a slot, so it now stays out of the day grid and waits
    // in the tray until someone gives it a time.
    ordinal: validDue ? ordinalForDate(due) : null,
    start: validDue ? startMinutes : null,
    startLabel: validDue ? formatTime(due) : 'Anytime',
    endLabel: validDue ? formatTime(end) : '',
    kind,
    metadata,
    boardId: task.board_id || null,
    columnId: task.column_id || null,
    remoteStatus: task.status || 'todo',
    meetingUrl: metadata.meeting_url || '',
    location: metadata.location || '',
    deliverable: metadata.deliverable || '',
    recurrence,
    variant: priority === 'urgent' ? 'primary' : 'light',
    status: STATUS_FROM_REMOTE[task.status] || 'scheduled',
    title: task.title || 'Untitled task',
    description: task.description || 'Synced from your Tickit workspace.',
    meta: repeatLabel
      ? `${priority.charAt(0).toUpperCase()}${priority.slice(1)} priority · ${repeatLabel}`
      : `${priority.charAt(0).toUpperCase()}${priority.slice(1)} priority`,
    priority,
    deepMinutes,
    assigneeId: task.assigned_to || null,
    approverId: task.approver_id || null,
    access: task.access || 'edit',
    workspace: workspaceName || 'Workspace',
    createdAt: task.created_at,
    updatedAt: task.updated_at,
  };
}

/* --------------------------------------------------------------- Remote sync */

/**
 * Apply pulled sync changes to the task store.
 *
 * The change feed carries task rows from other devices, so a task edited
 * elsewhere appears (or disappears) without waiting for a manual re-hydrate.
 * The caller persists the store after this returns.
 */
/**
 * A queued offline create gets a client UUID, but the server may assign its own
 * id when the operation is applied. Point the local row at the saved id so the
 * pulled change feed updates it instead of adding a duplicate.
 */
export function remapTaskId(fromId, toId) {
  if (!fromId || !toId || fromId === toId) return state;

  const existing = state.tasks.find((task) => task.id === fromId);
  if (!existing) return state;

  const tasks = state.tasks.map((task) =>
    task.id === fromId ? { ...task, id: toId } : task,
  );

  setState({ tasks });
  saveTaskCache(state.workspaceId, tasks);
  return state;
}

export function applyRemoteChanges(workspaceId, changes, workspaceName) {
  if (!workspaceId || state.workspaceId !== workspaceId) return state;
  if (!Array.isArray(changes) || changes.length === 0) return state;

  let tasks = state.tasks;
  let changed = false;

  for (const change of changes) {
    if (change?.entity_type !== 'task' || !change.entity_id) continue;

    const id = change.entity_id;

    if (change.operation === 'delete') {
      const remaining = tasks.filter((task) => task.id !== id);

      if (remaining.length !== tasks.length) {
        tasks = remaining;
        changed = true;
        void cancelTaskReminder(id);
      }

      continue;
    }

    if (!change.payload || change.payload.id !== id) continue;

    const mapped = mapRemoteTask(
      change.payload,
      workspaceName || getWorkspaceSnapshot().name,
    );
    const existing = tasks.find((task) => task.id === id);

    tasks = existing
      ? tasks.map((task) =>
          task.id === id
            ? {
                ...task,
                ...mapped,
                previousStatus: task.previousStatus,
                deepMinutes: task.deepMinutes ?? mapped.deepMinutes,
              }
            : task,
        )
      : [mapped, ...tasks];
    changed = true;
  }

  if (!changed) return state;

  setState({ tasks, source: 'remote' });
  saveTaskCache(workspaceId, tasks);
  return state;
}

/* ------------------------------------------------------------------ Hydration */

let hydrating = null;

/** Pull tasks for the active workspace (or keep the local demo data). */
export function hydrateTasks({ force = false } = {}) {
  if (hydrating && !force) return hydrating;
  if (state.ready && !force) return Promise.resolve(state);

  const workspace = getWorkspaceSnapshot();
  const workspaceId = workspace.id;
  const remote = Boolean(workspaceId && getAccessToken());

  setState({
    ...(force ? { ready: false } : null),
    syncState: remote ? 'syncing' : 'idle',
  });

  hydrating = (async () => {
    if (!remote) {
      setState({
        // A signed-in account is never shown the seeded demo tasks: no
        // workspace yet means an empty day, not a showcase.
        tasks: Boolean(getAccessToken()) ? [] : SEED_TASKS.map(cloneTask),
        ready: true,
        syncState: 'idle',
        source: Boolean(getAccessToken()) ? 'remote' : 'demo',
        workspaceId: null,
      });
      hydrating = null;
      return state;
    }

    try {
      const data = await fetchTasks(workspaceId);
      const remoteTasks = (data?.tasks ?? []).map((task) =>
        mapRemoteTask(task, workspace.name),
      );

      // A real workspace owns its task list: when it has no tasks yet the day
      // is genuinely empty, so the seeded demo data is never mixed back in.
      setState({
        tasks: remoteTasks,
        ready: true,
        syncState: 'synced',
        source: 'remote',
        workspaceId,
        lastSyncedAt: Date.now(),
      });
      saveTaskCache(workspaceId, remoteTasks);
    } catch {
      const cached = await readTaskCache(workspaceId);

      setState({
        tasks:
          cached ??
          (Boolean(getAccessToken())
            ? []
            : state.tasks.length
              ? state.tasks
              : SEED_TASKS.map(cloneTask)),
        ready: true,
        syncState: 'offline',
        source: cached ? 'remote' : state.source,
        workspaceId,
      });
    } finally {
      hydrating = null;
    }

    return state;
  })();

  return hydrating;
}

/* ----------------------------------------------------------------- Mutations */

function withoutKey(map, id) {
  const next = { ...map };
  delete next[id];
  return next;
}

async function persistStatus(id, status) {
  const task = state.tasks.find((item) => item.id === id);
  if (!task) return Promise.resolve();

  const { workspaceId } = state;

  if (task.source !== 'remote' || !workspaceId) {
    setState({ syncState: 'idle' });
    return Promise.resolve();
  }

  setState({ pending: { ...state.pending, [id]: true } });

  try {
    await patchRemoteTask(workspaceId, id, {
      status: toRemoteStatus(status),
    });
    setState({
      pending: withoutKey(state.pending, id),
      syncState: 'synced',
      lastSyncedAt: Date.now(),
    });
  } catch {
    enqueueSyncOperation({
      workspaceId,
      entityType: 'task',
      entityId: id,
      operation: 'upsert',
      baseVersion: task.version,
      payload: { status: toRemoteStatus(status) },
    });

    setState({
      pending: withoutKey(state.pending, id),
      syncState: 'offline',
    });
  }
}

function applyStatus(id, status) {
  const current = state.tasks.find((task) => task.id === id);
  if (!current) return Promise.resolve();

  const becomingDone = isDoneStatus(status) && !isDoneStatus(current.status);

  const tasks = state.tasks.map((task) =>
    task.id === id
      ? { ...task, previousStatus: task.status, status }
      : task,
  );

  setState({ tasks });
  saveTaskCache(state.workspaceId, tasks);

  if (becomingDone) {
    // A finished task must not remind you later that it is due.
    void cancelTaskReminder(id);
    scheduleNextOccurrence(current);
  }

  return persistStatus(id, status);
}

/**
 * Recurring tasks roll forward: finishing one creates the next occurrence so a
 * daily task keeps its slot tomorrow instead of disappearing from the plan.
 */
function scheduleNextOccurrence(task) {
  if (task.ordinal == null) return;

  const nextOrdinal = nextRecurrenceOrdinal(task.ordinal, task.recurrence);
  if (nextOrdinal == null) return;

  const alreadyScheduled = state.tasks.some(
    (item) =>
      item.metadata?.recurring_from === task.id && item.ordinal === nextOrdinal,
  );
  if (alreadyScheduled) return;

  addTask({
    title: task.title,
    description: task.description,
    ordinal: nextOrdinal,
    start: task.start ?? 540,
    deepMinutes: task.deepMinutes ?? 30,
    priority: task.priority,
    kind: task.kind,
    recurrence: task.recurrence,
    metadata: { ...(task.metadata || {}), recurring_from: task.id },
    workspace: task.workspace,
  }).catch(() => {});
}

/** Mark done, or reopen if the task is already complete. */
export function markDone(id) {
  const task = state.tasks.find((item) => item.id === id);
  if (!task) return Promise.resolve();

  const nextStatus = isDoneStatus(task.status)
    ? task.previousStatus || 'scheduled'
    : 'done';

  return applyStatus(id, nextStatus);
}

/** Swipe-left approval. Approving again reopens the task. */
export function approveTask(id) {
  const task = state.tasks.find((item) => item.id === id);
  if (!task) return Promise.resolve();

  const nextStatus =
    task.status === 'approved'
      ? task.previousStatus || 'scheduled'
      : 'approved';

  return applyStatus(id, nextStatus);
}

/** Used by the Today screen's "Mark done" control. */
export function toggleDone(id) {
  const task = state.tasks.find((item) => item.id === id);
  if (!task) return Promise.resolve();

  return applyStatus(id, isDoneStatus(task.status) ? 'scheduled' : 'done');
}

/** Push any queued edits, then re-pull from the server. */
export async function retrySync() {
  const result = await syncNow();

  if (!result?.ok) return state;

  return hydrateTasks({ force: true });
}

/* ------------------------------------------------------------- Local writes */

const minutesToLabel = (minutes) => {
  const hours24 = Math.floor(minutes / 60) % 24;
  const mins = minutes % 60;
  const suffix = hours24 >= 12 ? 'PM' : 'AM';
  const hours12 = hours24 % 12 || 12;
  return `${pad(hours12)}:${pad(mins)} ${suffix}`;
};

let localTaskCount = 0;

const REMOTE_PRIORITY = {
  low: 'low',
  normal: 'medium',
  medium: 'medium',
  high: 'high',
  urgent: 'urgent',
};

/** ISO timestamp for "ordinal at HH:MM", aligned with the day grid. */
function dueAtFor(ordinal, start) {
  const info = ordinalToDateInfo(ordinal);
  const date = new Date(info.year, info.month - 1, info.day, 0, 0, 0, 0);
  date.setMinutes(start || 0);
  return date.toISOString();
}

/**
 * Capture a task.
 *
 * The task is inserted into the shared store immediately so Quick Add can
 * close without waiting, then persisted through the create endpoint when the
 * workspace is remote. A failed write keeps the task locally and flips the
 * sync pill to "Offline".
 */
export async function addTask({
  title,
  description,
  ordinal = TODAY_ORDINAL,
  start = 540,
  deepMinutes = 30,
  priority = 'normal',
  kind = 'focus',
  recurrence = 'none',
  metadata = {},
  assigneeId = null,
  workspace,
} = {}) {
  localTaskCount += 1;

  const { workspaceId } = state;
  const remote = Boolean(workspaceId && getAccessToken());
  const cleanMetadata = metadata && typeof metadata === 'object' ? metadata : {};
  const repeat = normalizeRecurrence(recurrence ?? cleanMetadata.recurrence);
  const repeatLabel = recurrenceLabel(repeat);

  // The server keeps task extras in the metadata JSON, so the repeat rule
  // travels with the task and survives a reload on any device.
  if (repeat === 'none') {
    delete cleanMetadata.recurrence;
  } else {
    cleanMetadata.recurrence = repeat;
  }

  const task = {
    id: remote ? uuidv4() : `local-${Date.now()}-${localTaskCount}`,
    version: remote ? 1 : undefined,
    source: 'demo',
    ordinal,
    start,
    startLabel: minutesToLabel(start),
    endLabel: minutesToLabel(start + deepMinutes),
    kind,
    metadata: cleanMetadata,
    assigneeId,
    recurrence: repeat,
    meetingUrl: cleanMetadata.meeting_url || '',
    location: cleanMetadata.location || '',
    deliverable: cleanMetadata.deliverable || '',
    variant: priority === 'urgent' ? 'primary' : 'light',
    status: 'scheduled',
    title: (title ?? '').trim() || 'Untitled task',
    description: (description ?? '').trim() || 'Captured from Quick Add.',
    meta: repeatLabel ? `${deepMinutes}m ${kind} · ${repeatLabel}` : `${deepMinutes}m ${kind}`,
    priority,
    deepMinutes,
    workspace: workspace || getWorkspaceSnapshot().name || 'Personal',
  };

  setState({ tasks: [task, ...state.tasks] });
  saveTaskCache(state.workspaceId, state.tasks);

  const activeWorkspace = getWorkspaceSnapshot();

  if (!workspaceId || !getAccessToken()) {
    setState({ syncState: 'idle' });
    return task;
  }

  setState({
    pending: { ...state.pending, [task.id]: true },
    syncState: 'syncing',
  });

  try {
    const data = await createTask(workspaceId, {
      title: task.title,
      description: task.description,
      status: 'todo',
      priority: REMOTE_PRIORITY[priority] || 'medium',
      kind,
      duration_minutes: deepMinutes,
      metadata: cleanMetadata,
      due_at: dueAtFor(ordinal, start),
      ...(assigneeId ? { assigned_to: assigneeId } : null),
    });

    const saved = data?.task
      ? mapRemoteTask(data.task, activeWorkspace.name)
      : { ...task, source: 'remote' };

    setState({
      tasks: state.tasks.map((item) => (item.id === task.id ? saved : item)),
      pending: withoutKey(state.pending, task.id),
      syncState: 'synced',
      lastSyncedAt: Date.now(),
    });
    saveTaskCache(state.workspaceId, state.tasks);

    return saved;
  } catch {
    enqueueSyncOperation({
      workspaceId,
      entityType: 'task',
      entityId: task.id,
      operation: 'upsert',
      payload: {
        title: task.title,
        description: task.description,
        status: 'todo',
        priority: REMOTE_PRIORITY[priority] || 'medium',
        kind,
        duration_minutes: deepMinutes,
        metadata: cleanMetadata,
        due_at: dueAtFor(ordinal, start),
        ...(assigneeId ? { assigned_to: assigneeId } : null),
      },
    });

    const queued = { ...task, source: 'remote' };
    setState({
      tasks: state.tasks.map((item) =>
        item.id === task.id ? queued : item,
      ),
      pending: withoutKey(state.pending, task.id),
      syncState: 'offline',
    });
    saveTaskCache(state.workspaceId, state.tasks);
    return queued;
  }
}

/**
 * Edit a task from the swipe action / edit screen.
 *
 * Local (demo) tasks are only updated on device. Remote tasks are patched to
 * the server too; a failed write keeps the local edit and flags the sync pill.
 */
export function updateTask(id, patch) {
  const current = state.tasks.find((task) => task.id === id);
  if (!current) return Promise.resolve();

  const next = { ...current, ...patch, updatedAt: Date.now() };
  const startChanged = patch.start != null;
  const durationChanged = patch.deepMinutes != null;

  // Moving a task to another day or time has to relabel both ends of the
  // block; before this only a duration change refreshed the card.
  if (startChanged) {
    next.startLabel = minutesToLabel(patch.start);
  }
  if (startChanged || durationChanged) {
    next.endLabel = minutesToLabel((next.start ?? 0) + (next.deepMinutes ?? 30));
  }

  if (patch.recurrence != null) {
    next.recurrence = normalizeRecurrence(patch.recurrence);
    next.metadata = { ...(next.metadata || {}) };
    if (next.recurrence === 'none') {
      delete next.metadata.recurrence;
    } else {
      next.metadata.recurrence = next.recurrence;
    }
    const label = recurrenceLabel(next.recurrence);
    const base = `${next.deepMinutes ?? 30}m ${next.kind || 'focus'}`;
    next.meta = label ? `${base} · ${label}` : base;
  }

  setState({
    tasks: state.tasks.map((task) => (task.id === id ? next : task)),
  });
  saveTaskCache(state.workspaceId, state.tasks);

  const { workspaceId } = state;

  if (current.source !== 'remote' || !workspaceId) {
    setState({ syncState: 'idle' });
    return Promise.resolve(next);
  }

  setState({
    pending: { ...state.pending, [id]: true },
    syncState: 'syncing',
  });

  return patchRemoteTask(workspaceId, id, {
    title: next.title,
    description: next.description,
    priority: REMOTE_PRIORITY[next.priority] || 'medium',
    kind: next.kind || 'focus',
    duration_minutes: next.deepMinutes || 30,
    metadata: next.metadata || {},
    ...(patch.status !== undefined
      ? { status: toRemoteStatus(next.status) }
      : null),
    ...(patch.assigneeId !== undefined
      ? { assigned_to: next.assigneeId || null }
      : null),
    ...(patch.boardId !== undefined
      ? { board_id: next.boardId || null }
      : null),
    ...(patch.columnId !== undefined
      ? { column_id: next.columnId || null }
      : null),
    ...(patch.ordinal != null || patch.start != null
      ? { due_at: dueAtFor(next.ordinal ?? TODAY_ORDINAL, next.start ?? 540) }
      : null),
  })
    .then(() => {
      setState({
        pending: withoutKey(state.pending, id),
        syncState: 'synced',
        lastSyncedAt: Date.now(),
      });
      return next;
    })
    .catch(() => {
      enqueueSyncOperation({
        workspaceId,
        entityType: 'task',
        entityId: id,
        operation: 'upsert',
        baseVersion: current.version,
        payload: {
          title: next.title,
          description: next.description,
          priority: REMOTE_PRIORITY[next.priority] || 'medium',
          kind: next.kind || 'focus',
          duration_minutes: next.deepMinutes || 30,
          metadata: next.metadata || {},
          ...(patch.status !== undefined
            ? { status: toRemoteStatus(next.status) }
            : null),
          ...(patch.assigneeId !== undefined
            ? { assigned_to: next.assigneeId || null }
            : null),
          ...(patch.boardId !== undefined
            ? { board_id: next.boardId || null }
            : null),
          ...(patch.columnId !== undefined
            ? { column_id: next.columnId || null }
            : null),
          ...(patch.ordinal != null || patch.start != null
            ? { due_at: dueAtFor(next.ordinal ?? TODAY_ORDINAL, next.start ?? 540) }
            : null),
        },
      });

      setState({
        pending: withoutKey(state.pending, id),
        syncState: 'offline',
      });
      return next;
    });
}

/**
 * Delete a task.
 *
 * The row disappears immediately so the UI never waits on the network. Remote
 * tasks delete on the server; a failed call queues the delete in the outbox so
 * the next sync finishes the job.
 */
export function removeTask(id) {
  const task = state.tasks.find((item) => item.id === id);
  if (!task) return Promise.resolve();

  const tasks = state.tasks.filter((item) => item.id !== id);

  setState({ tasks, pending: withoutKey(state.pending, id) });
  saveTaskCache(state.workspaceId, tasks);
  void cancelTaskReminder(id);

  const { workspaceId } = state;

  if (task.source !== 'remote' || !workspaceId || !getAccessToken()) {
    setState({ syncState: 'idle' });
    return Promise.resolve();
  }

  return deleteRemoteTask(workspaceId, id)
    .then(() => {
      setState({ syncState: 'synced', lastSyncedAt: Date.now() });
    })
    .catch(() => {
      enqueueSyncOperation({
        workspaceId,
        entityType: 'task',
        entityId: id,
        operation: 'delete',
        baseVersion: task.version,
      });
      setState({ syncState: 'offline' });
    });
}

registerSyncTaskHandlers({ applyRemoteChanges, remapTaskId });
