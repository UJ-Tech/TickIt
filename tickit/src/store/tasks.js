import { useSyncExternalStore } from 'react';

import { fetchTaskUpdates, patchTaskStatus } from '../api/client';
import { isDoneStatus, SEED_TASKS } from '../data/tasks';

/**
 * Tiny session store for tasks.
 *
 * Screens read the same source of truth, so marking a task done on Today is
 * reflected on Timeline (and in search) immediately. Mutations are optimistic
 * and persisted to the temp API; if the API is unreachable the change still
 * sticks for the session and the UI shows an "Offline" sync pill.
 */

const cloneTask = (task) => ({ ...task });

let state = {
  tasks: SEED_TASKS.map(cloneTask),
  ready: false,
  syncState: 'idle', // idle | syncing | synced | offline
  pending: {},
  lastSyncedAt: null,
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

let hydrating = null;

/** Pull persisted statuses from the temp API once per session. */
export function hydrateTasks({ force = false } = {}) {
  if (hydrating && !force) return hydrating;
  if (state.ready && !force) return Promise.resolve(state);

  setState({
    ...(force ? { ready: false } : null),
    syncState: 'syncing',
  });

  hydrating = (async () => {
    try {
      const data = await fetchTaskUpdates();
      const updates = data?.updates ?? {};
      const tasks = state.tasks.map((task) =>
        updates[task.id]?.status
          ? { ...task, status: updates[task.id].status }
          : task,
      );

      setState({
        tasks,
        ready: true,
        syncState: 'synced',
        lastSyncedAt: Date.now(),
      });
    } catch {
      setState({ ready: true, syncState: 'offline' });
    } finally {
      hydrating = null;
    }

    return state;
  })();

  return hydrating;
}

function withoutKey(map, id) {
  const next = { ...map };
  delete next[id];
  return next;
}

async function persistStatus(id, status) {
  setState({ pending: { ...state.pending, [id]: true } });

  try {
    await patchTaskStatus(id, status);
    setState({
      pending: withoutKey(state.pending, id),
      syncState: 'synced',
      lastSyncedAt: Date.now(),
    });
  } catch {
    setState({
      pending: withoutKey(state.pending, id),
      syncState: 'offline',
    });
  }
}

function applyStatus(id, status) {
  const current = state.tasks.find((task) => task.id === id);
  if (!current) return Promise.resolve();

  const tasks = state.tasks.map((task) =>
    task.id === id
      ? { ...task, previousStatus: task.status, status }
      : task,
  );

  setState({ tasks });
  return persistStatus(id, status);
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

/** Re-run persistence for every locally-modified task (offline recovery). */
export async function retrySync() {
  setState({ syncState: 'syncing' });
  const pendingIds = Object.keys(
    state.tasks.reduce((acc, task) => {
      if (task.previousStatus && task.previousStatus !== task.status) {
        acc[task.id] = true;
      }
      return acc;
    }, {}),
  );

  if (!pendingIds.length) {
    return hydrateTasks({ force: true });
  }

  await Promise.all(
    pendingIds.map((id) => {
      const task = state.tasks.find((item) => item.id === id);
      return task ? persistStatus(id, task.status) : null;
    }),
  );

  return state;
}
