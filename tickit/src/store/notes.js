import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

import { fetchNotes } from '../api/client';
import { getAccessToken } from '../api/session';
import { uuidv4 } from '../utils/ids';
import {
  enqueueSyncOperation,
  getSyncSnapshot,
  registerSyncEntityHandlers,
  scheduleSync,
} from './sync';
import { getWorkspaceSnapshot } from './workspace';

/**
 * Notes store.
 *
 * Notes are pulled from the backend and merged with the same rules as tasks:
 * a locally queued edit wins until its sync operation is acknowledged, then the
 * change feed becomes the source of truth. Keeping this outside a screen means
 * a note saved on one device appears in the board notes list on another.
 */
const CACHE_KEY = 'tickit.notes.v1';

const DEFAULT_STATE = {
  ready: false,
  notes: [],
  workspaceId: null,
  lastSyncedAt: null,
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

export function getNotesSnapshot() {
  return state;
}

export function useNotes() {
  return useSyncExternalStore(subscribe, getNotesSnapshot, getNotesSnapshot);
}

async function readCache(workspaceId) {
  try {
    const raw = await AsyncStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const stored = JSON.parse(raw);
    if (stored?.workspaceId !== workspaceId || !Array.isArray(stored.notes)) {
      return null;
    }
    return stored.notes;
  } catch {
    return null;
  }
}

function saveCache(workspaceId, notes) {
  if (!workspaceId) return;
  AsyncStorage.setItem(
    CACHE_KEY,
    JSON.stringify({ workspaceId, notes }),
  ).catch(() => {});
}

function pendingNoteIds(workspaceId) {
  return new Set(
    getSyncSnapshot().outbox
      .filter(
        (operation) =>
          operation.workspaceId === workspaceId &&
          operation.entityType === 'note',
      )
      .map((operation) => operation.entityId),
  );
}

export function resetNotes() {
  state = { ...DEFAULT_STATE };
  emit();
  AsyncStorage.removeItem(CACHE_KEY).catch(() => {});
}

/** Replace or insert one note in the local list. */
export function upsertLocalNote(note) {
  if (!note?.id) return state;

  const exists = state.notes.some((item) => item.id === note.id);
  const notes = exists
    ? state.notes.map((item) => (item.id === note.id ? { ...item, ...note } : item))
    : [note, ...state.notes];

  setState({ notes });
  saveCache(state.workspaceId, notes);
  return state;
}

export function removeLocalNote(noteId) {
  if (!noteId) return state;

  const notes = state.notes.filter((item) => item.id !== noteId);
  if (notes.length === state.notes.length) return state;

  setState({ notes });
  saveCache(state.workspaceId, notes);
  return state;
}

let hydrating = null;

/** Pull notes for the active workspace, keeping queued local edits on top. */
export function hydrateNotes({ force = false } = {}) {
  if (hydrating && !force) return hydrating;

  const workspace = getWorkspaceSnapshot();
  const workspaceId = workspace.id;

  if (!workspaceId || !getAccessToken()) {
    setState({ ...DEFAULT_STATE, ready: true });
    return Promise.resolve(state);
  }

  // Switching workspace must refetch: a cached list belongs to the old one.
  if (state.ready && state.workspaceId === workspaceId && !force) {
    return Promise.resolve(state);
  }

  hydrating = (async () => {
    const cached = await readCache(workspaceId);
    const base = cached || state.notes;

    if (cached) {
      setState({ notes: cached, ready: true, workspaceId });
    }

    try {
      const data = await fetchNotes(workspaceId);
      const fetched = Array.isArray(data?.notes) ? data.notes : [];
      const pending = pendingNoteIds(workspaceId);
      const deletedIds = new Set(
        getSyncSnapshot().outbox
          .filter(
            (operation) =>
              operation.workspaceId === workspaceId &&
              operation.entityType === 'note' &&
              operation.operation === 'delete',
          )
          .map((operation) => operation.entityId),
      );

      const localById = new Map(
        base
          .filter((note) => pending.has(note.id) && !deletedIds.has(note.id))
          .map((note) => [note.id, note]),
      );
      const merged = fetched
        .filter((note) => !deletedIds.has(note.id))
        .map((note) => ({ ...note, ...(localById.get(note.id) || {}) }));

      const fetchedIds = new Set(fetched.map((note) => note.id));
      for (const note of base) {
        if (
          pending.has(note.id) &&
          !deletedIds.has(note.id) &&
          !fetchedIds.has(note.id)
        ) {
          merged.unshift(note);
        }
      }

      setState({
        notes: merged,
        ready: true,
        workspaceId,
        lastSyncedAt: Date.now(),
      });
      saveCache(workspaceId, merged);
    } catch {
      // Keep showing the cached copy; the queued edits are still safe.
      setState({ ready: true, workspaceId });
    }

    return state;
  })().finally(() => {
    hydrating = null;
  });

  return hydrating;
}

/** Merge notes pulled from the sync change feed. */
export function applyRemoteChanges(workspaceId, changes) {
  if (!workspaceId) return state;
  if (state.workspaceId && state.workspaceId !== workspaceId) return state;
  if (!Array.isArray(changes) || changes.length === 0) return state;

  const pending = pendingNoteIds(workspaceId);
  let notes = state.notes;
  let changed = false;

  for (const change of changes) {
    if (change?.entity_type !== 'note' || !change.entity_id) continue;

    const id = change.entity_id;

    if (change.operation === 'delete') {
      const remaining = notes.filter((note) => note.id !== id);
      if (remaining.length !== notes.length) {
        notes = remaining;
        changed = true;
      }
      continue;
    }

    const payload = change.payload;
    if (!payload || payload.id !== id) continue;
    // A queued local edit has not reached the server yet; do not let an older
    // server row overwrite it.
    if (pending.has(id)) continue;

    const existing = notes.find((note) => note.id === id);
    notes = existing
      ? notes.map((note) => (note.id === id ? { ...note, ...payload } : note))
      : [payload, ...notes];
    changed = true;
  }

  if (!changed) return state;

  setState({ notes, workspaceId: state.workspaceId || workspaceId });
  saveCache(state.workspaceId || workspaceId, notes);
  return state;
}

/* ------------------------------------------------------------- Local writes */

function queueNoteUpsert(note, baseVersion) {
  const workspaceId = state.workspaceId || getWorkspaceSnapshot().id;

  enqueueSyncOperation({
    workspaceId,
    entityType: 'note',
    entityId: note.id,
    operation: 'upsert',
    baseVersion,
    payload: { title: note.title, content: note.content },
  });
  scheduleSync();
}

/**
 * Write a note locally first, then let the outbox push it.
 *
 * The note id is generated here so a newly created note can be reopened, sent
 * for review and edited offline before the server ever answers. Every write
 * goes through the sync queue, so the change feed stays identical no matter
 * whether the app was online.
 */
export function saveNote({ id = null, title = '', content = '', baseVersion } = {}) {
  const workspaceId = state.workspaceId || getWorkspaceSnapshot().id;

  if (!workspaceId) {
    return Promise.resolve({ ok: false, message: 'No active workspace.' });
  }

  const noteId = id || uuidv4();
  const existing = state.notes.find((note) => note.id === noteId);
  const note = {
    ...(existing || {}),
    id: noteId,
    workspace_id: workspaceId,
    title: title.trim(),
    content,
    version: existing?.version,
  };

  if (state.workspaceId !== workspaceId) {
    setState({ workspaceId });
  }

  upsertLocalNote(note);

  if (!getAccessToken()) {
    return Promise.resolve({ ok: true, note, queued: true });
  }

  queueNoteUpsert(note, baseVersion ?? existing?.version);
  return Promise.resolve({ ok: true, note });
}

/** Remove a note locally and queue the delete for the next sync. */
export function removeNote(noteId) {
  const note = state.notes.find((item) => item.id === noteId);
  if (!note) return Promise.resolve({ ok: true });

  removeLocalNote(noteId);

  const workspaceId = state.workspaceId || getWorkspaceSnapshot().id;
  if (!workspaceId || !getAccessToken()) {
    return Promise.resolve({ ok: true, queued: true });
  }

  enqueueSyncOperation({
    workspaceId,
    entityType: 'note',
    entityId: noteId,
    operation: 'delete',
    baseVersion: note.version,
  });
  scheduleSync();
  return Promise.resolve({ ok: true });
}

registerSyncEntityHandlers('note', { applyRemoteChanges });
