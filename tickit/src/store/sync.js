import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { AppState, Platform } from 'react-native';

import {
  fetchSyncConflicts,
  pullSync,
  pushSync,
  resolveSyncConflict,
} from '../api/client';
import { getAccessToken } from '../api/session';
import { uuidv4 } from '../utils/ids';
import { getWorkspaceSnapshot } from './workspace';

const entityHandlers = new Map();

/**
 * Register how one entity type merges pulled changes locally.
 *
 * Handlers are shaped as `{ applyRemoteChanges(workspaceId, changes, workspaceName), remapId(from, to) }`.
 * Keeping this generic lets tasks, notes, boards, approvals and checklists all
 * share the same offline queue and change feed.
 */
export function registerSyncEntityHandlers(entityType, handlers) {
  entityHandlers.set(entityType, {
    ...(entityHandlers.get(entityType) || {}),
    ...handlers,
  });
}

/** Backwards-compatible helper for the original task-only registration. */
export function registerSyncTaskHandlers(handlers) {
  registerSyncEntityHandlers('task', handlers);
}

function dispatchRemoteChanges(workspaceId, changes, workspaceName) {
  if (!Array.isArray(changes) || changes.length === 0) return;

  const byEntity = new Map();
  for (const change of changes) {
    const type = change?.entity_type;
    if (!type) continue;
    if (!byEntity.has(type)) byEntity.set(type, []);
    byEntity.get(type).push(change);
  }

  for (const [entityType, entityChanges] of byEntity) {
    const handler = entityHandlers.get(entityType);
    if (!handler?.applyRemoteChanges) continue;
    try {
      handler.applyRemoteChanges(workspaceId, entityChanges, workspaceName);
    } catch {
      // One bad merge must not abort the rest of the change feed.
    }
  }
}

/**
 * Offline-first sync queue.
 *
 * Every failed workspace write is stored here with an idempotency key and the
 * version it was based on. The queue is persisted with AsyncStorage, pushed in
 * batches when the app comes back online, and any version mismatch returns a
 * conflict that the Review screen can resolve.
 */
const STORAGE_KEY = 'tickit.sync.v1';
const MAX_BATCH = 100;
// Give a burst of edits one network trip. Saves stay safely persisted in the
// outbox immediately; this delay is only about avoiding a request per tap.
const LOCAL_SYNC_DELAY_MS = 12_000;

const DEFAULT_STATE = {
  ready: false,
  outbox: [],
  conflicts: [],
  cursor: 0,
  syncState: 'idle', // idle | syncing | synced | offline
  lastSyncedAt: null,
  error: null,
};

let state = { ...DEFAULT_STATE };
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

export function getSyncSnapshot() {
  return state;
}

export function useSync() {
  return useSyncExternalStore(subscribe, getSyncSnapshot, getSyncSnapshot);
}

async function persistState() {
  try {
    await AsyncStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ outbox: state.outbox, cursor: state.cursor }),
    );
  } catch {
    // The in-memory queue still works for this session.
  }
}

/** Restore the queue after an app restart. */
export async function loadSyncState() {
  if (state.ready) return state;

  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    const stored = raw ? JSON.parse(raw) : null;

    setState({
      ready: true,
      outbox: Array.isArray(stored?.outbox) ? stored.outbox : [],
      cursor: Number(stored?.cursor) || 0,
    });
  } catch {
    setState({ ready: true });
  }

  return state;
}

/** Queue a write for the sync endpoint. Repeated edits collapse into one op. */
export function enqueueSyncOperation({
  workspaceId,
  entityType,
  entityId = null,
  operation = 'upsert',
  baseVersion,
  payload,
}) {
  if (!workspaceId || !getAccessToken()) return null;

  const outbox = [...state.outbox];
  const existingIndex =
    operation === 'upsert'
      ? outbox.findIndex(
          (item) =>
            item.workspaceId === workspaceId &&
            item.entityId === entityId &&
            item.operation === 'upsert',
        )
      : -1;

  const entry = {
    id: uuidv4(),
    idempotencyKey: uuidv4(),
    workspaceId,
    entityType,
    entityId,
    operation,
    baseVersion,
    payload: payload || {},
    createdAt: Date.now(),
  };

  if (existingIndex >= 0) {
    const existing = outbox[existingIndex];
    outbox[existingIndex] = {
      ...existing,
      payload: { ...existing.payload, ...entry.payload },
      updatedAt: Date.now(),
    };
  } else {
    outbox.push(entry);
  }

  setState({ outbox });
  persistState();
  return entry;
}

function toPushOperation(item) {
  return {
    idempotency_key: item.idempotencyKey,
    entity_type: item.entityType,
    ...(item.entityId ? { entity_id: item.entityId } : {}),
    operation: item.operation,
    ...(item.baseVersion ? { base_version: item.baseVersion } : {}),
    payload: item.payload || {},
  };
}

let syncing = null;
let scheduledSync = null;
let scheduledSyncResolve = null;
let scheduledSyncTimer = null;

/**
 * Coalesce locally persisted edits into one background sync. Callers never
 * wait for the network before closing a form or updating a card.
 */
export function scheduleSync(delay = LOCAL_SYNC_DELAY_MS) {
  if (scheduledSync) return scheduledSync;

  scheduledSync = new Promise((resolve) => {
    scheduledSyncResolve = resolve;
    scheduledSyncTimer = setTimeout(() => {
      const resolveScheduled = scheduledSyncResolve;
      scheduledSync = null;
      scheduledSyncResolve = null;
      scheduledSyncTimer = null;
      syncNow().then(resolveScheduled);
    }, Math.max(0, delay));
  });

  return scheduledSync;
}

/** Push queued edits, then pull the workspace change feed. */
export function syncNow() {
  if (syncing) return syncing;

  syncing = (async () => {
    const workspace = getWorkspaceSnapshot();
    const workspaceId = workspace.id;

    if (!workspaceId || !getAccessToken()) {
      setState({ syncState: 'idle', error: null });
      return { ok: false, message: 'Sign in to sync this workspace.' };
    }

    setState({ syncState: 'syncing', error: null });

    const foundConflicts = [];
    let pending = state.outbox.filter(
      (item) => item.workspaceId === workspaceId,
    );

    try {
      while (pending.length > 0) {
        const batch = pending.slice(0, MAX_BATCH);
        const data = await pushSync(workspaceId, batch.map(toPushOperation));
        const results = data?.results ?? [];

        if (results.length === 0) break;

        const acknowledged = new Set(
          results.map((result) => result.idempotency_key),
        );

        for (const result of results) {
          if (result.status === 'conflict' && result.conflict) {
            foundConflicts.push(result.conflict);
            continue;
          }

          const queued = batch.find(
            (item) => item.idempotencyKey === result.idempotency_key,
          );

          if (
            queued?.entityType &&
            queued.entityId &&
            result.entity?.id &&
            result.entity.id !== queued.entityId
          ) {
            const handler = entityHandlers.get(queued.entityType);
            const remap = handler?.remapId || handler?.remapTaskId;
            if (remap) remap(queued.entityId, result.entity.id);
          }
        }

        pending = pending.filter(
          (item) => !acknowledged.has(item.idempotencyKey),
        );

        setState({
          outbox: state.outbox.filter(
            (item) => !acknowledged.has(item.idempotencyKey),
          ),
        });
        await persistState();
      }

      // Pull every page of the change feed and merge it into the local task
      // store, so edits from another device show up without a manual refresh.
      let cursor = state.cursor;
      let pages = 0;

      while (pages < 20) {
        const pulled = await pullSync(workspaceId, { cursor });
        const changes = pulled?.changes ?? [];
        const nextCursor = pulled?.nextCursor ?? cursor;

        dispatchRemoteChanges(
          workspaceId,
          changes,
          getWorkspaceSnapshot().name,
        );

        const previousCursor = cursor;
        cursor = nextCursor;
        pages += 1;

        if (!pulled?.hasMore || cursor <= previousCursor) break;
      }

      setState({
        cursor,
        syncState: 'synced',
        lastSyncedAt: Date.now(),
        error: null,
      });

      if (foundConflicts.length > 0) {
        await refreshConflicts({ silent: true });
      }

      return { ok: true, conflicts: foundConflicts };
    } catch (error) {
      setState({
        syncState: 'offline',
        error: error?.message || 'Unable to sync right now.',
      });
      return { ok: false, message: state.error };
    } finally {
      syncing = null;
    }
  })();

  return syncing;
}

/** Load open conflicts for the active workspace. */
export async function refreshConflicts({ silent = false } = {}) {
  const workspace = getWorkspaceSnapshot();

  if (!workspace.id || !getAccessToken()) {
    if (!silent) setState({ conflicts: [] });
    return [];
  }

  try {
    const data = await fetchSyncConflicts(workspace.id, 'open');
    const conflicts = data?.conflicts ?? [];
    setState({ conflicts, error: silent ? state.error : null });
    return conflicts;
  } catch (error) {
    setState({ error: error?.message || 'Unable to load conflicts.' });
    return state.conflicts;
  }
}

/** Resolve one conflict with keep_mine, keep_theirs, or keep_both. */
export async function resolveConflict(
  conflictId,
  resolution,
  mergedPayload = undefined,
) {
  const workspace = getWorkspaceSnapshot();

  if (!workspace.id) {
    return { ok: false, message: 'No active workspace.' };
  }

  try {
    await resolveSyncConflict(workspace.id, conflictId, {
      resolution,
      ...(mergedPayload ? { merged_payload: mergedPayload } : {}),
    });

    setState({
      conflicts: state.conflicts.filter((item) => item.id !== conflictId),
      error: null,
    });

    return { ok: true };
  } catch (error) {
    const message = error?.message || 'Unable to resolve the conflict.';
    setState({ error: message });
    return { ok: false, message };
  }
}

let watchingConnectivity = false;

/** Retry the queue when the app is foregrounded or the browser reconnects. */
export function watchSyncConnectivity() {
  if (watchingConnectivity) return;
  watchingConnectivity = true;

  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    window.addEventListener('online', () => {
      syncNow();
    });
  }

  AppState.addEventListener('change', (nextState) => {
    if (nextState === 'active') syncNow();
  });
}

/** Clear the queue when the account changes. */
export function resetSync() {
  if (scheduledSyncTimer) clearTimeout(scheduledSyncTimer);
  if (scheduledSyncResolve) {
    scheduledSyncResolve({ ok: false, message: 'Sync queue was reset.' });
  }
  scheduledSyncTimer = null;
  scheduledSync = null;
  scheduledSyncResolve = null;
  state = { ...DEFAULT_STATE, ready: true };
  emit();
  AsyncStorage.removeItem(STORAGE_KEY).catch(() => {});
}
