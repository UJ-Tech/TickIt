import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

import { fetchBoardColumns, fetchBoards } from '../api/client';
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
 * Boards store.
 *
 * Boards and their columns move through the same sync pipeline as tasks and
 * notes. The screen reads boards from here, a board rename from another device
 * arrives through the change feed, and queued offline edits are layered on top
 * until they are acknowledged.
 */
const CACHE_KEY = 'tickit.boards.v1';

const DEFAULT_STATE = {
  ready: false,
  boards: [],
  columnsByBoard: {},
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

export function getBoardsSnapshot() {
  return state;
}

export function useBoards() {
  return useSyncExternalStore(subscribe, getBoardsSnapshot, getBoardsSnapshot);
}

async function readCache(workspaceId) {
  try {
    const raw = await AsyncStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const stored = JSON.parse(raw);
    if (stored?.workspaceId !== workspaceId || !Array.isArray(stored.boards)) {
      return null;
    }
    return {
      boards: stored.boards,
      columnsByBoard:
        stored.columnsByBoard && typeof stored.columnsByBoard === 'object'
          ? stored.columnsByBoard
          : {},
    };
  } catch {
    return null;
  }
}

function saveCache(workspaceId, boards, columnsByBoard) {
  if (!workspaceId) return;
  AsyncStorage.setItem(
    CACHE_KEY,
    JSON.stringify({ workspaceId, boards, columnsByBoard }),
  ).catch(() => {});
}

function pendingOperations(workspaceId, entityType) {
  return getSyncSnapshot().outbox.filter(
    (operation) =>
      operation.workspaceId === workspaceId &&
      operation.entityType === entityType,
  );
}

export function resetBoards() {
  state = { ...DEFAULT_STATE };
  emit();
  AsyncStorage.removeItem(CACHE_KEY).catch(() => {});
}

export function upsertLocalBoard(board) {
  if (!board?.id) return state;

  const exists = state.boards.some((item) => item.id === board.id);
  const boards = exists
    ? state.boards.map((item) =>
        item.id === board.id ? { ...item, ...board } : item,
      )
    : [board, ...state.boards];

  setState({ boards });
  saveCache(state.workspaceId, boards, state.columnsByBoard);
  return state;
}

export function removeLocalBoard(boardId) {
  if (!boardId) return state;

  const boards = state.boards.filter((item) => item.id !== boardId);
  if (boards.length === state.boards.length) return state;

  const columnsByBoard = { ...state.columnsByBoard };
  delete columnsByBoard[boardId];

  setState({ boards, columnsByBoard });
  saveCache(state.workspaceId, boards, columnsByBoard);
  return state;
}

export function setLocalColumns(boardId, columns) {
  if (!boardId) return state;

  const columnsByBoard = {
    ...state.columnsByBoard,
    [boardId]: Array.isArray(columns) ? columns : [],
  };
  setState({ columnsByBoard });
  saveCache(state.workspaceId, state.boards, columnsByBoard);
  return state;
}

export function upsertLocalColumn(boardId, column) {
  if (!boardId || !column?.id) return state;

  const current = state.columnsByBoard[boardId] || [];
  const exists = current.some((item) => item.id === column.id);
  const next = exists
    ? current.map((item) => (item.id === column.id ? { ...item, ...column } : item))
    : [...current, column];

  return setLocalColumns(boardId, next);
}

export function removeLocalColumn(boardId, columnId) {
  if (!boardId || !columnId) return state;

  const current = state.columnsByBoard[boardId] || [];
  const next = current.filter((item) => item.id !== columnId);
  if (next.length === current.length) return state;

  return setLocalColumns(boardId, next);
}

let hydrating = null;

/** Pull boards for the active workspace, keeping queued local edits on top. */
export function hydrateBoards({ force = false } = {}) {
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
    const base = cached?.boards || state.boards;
    const baseColumns = cached?.columnsByBoard || state.columnsByBoard;

    if (cached) {
      setState({
        boards: cached.boards,
        columnsByBoard: cached.columnsByBoard,
        ready: true,
        workspaceId,
      });
    }

    try {
      const data = await fetchBoards(workspaceId);
      const fetched = Array.isArray(data?.boards) ? data.boards : [];
      const pending = pendingOperations(workspaceId, 'board');
      const pendingIds = new Set(pending.map((operation) => operation.entityId));
      const deletedIds = new Set(
        pending
          .filter((operation) => operation.operation === 'delete')
          .map((operation) => operation.entityId),
      );

      const localById = new Map(
        base
          .filter((board) => pendingIds.has(board.id) && !deletedIds.has(board.id))
          .map((board) => [board.id, board]),
      );
      const merged = fetched
        .filter((board) => !deletedIds.has(board.id))
        .map((board) => ({ ...board, ...(localById.get(board.id) || {}) }));

      const fetchedIds = new Set(fetched.map((board) => board.id));
      for (const board of base) {
        if (
          pendingIds.has(board.id) &&
          !deletedIds.has(board.id) &&
          !fetchedIds.has(board.id)
        ) {
          merged.unshift(board);
        }
      }

      setState({
        boards: merged,
        columnsByBoard: baseColumns,
        ready: true,
        workspaceId,
        lastSyncedAt: Date.now(),
      });
      saveCache(workspaceId, merged, baseColumns);
    } catch {
      setState({ ready: true, workspaceId });
    }

    return state;
  })().finally(() => {
    hydrating = null;
  });

  return hydrating;
}

const loadingColumns = new Set();

/** Load (and cache) the columns for one board. */
export function loadBoardColumns(boardId, { force = false } = {}) {
  const workspace = getWorkspaceSnapshot();
  const workspaceId = workspace.id;

  if (!workspaceId || !boardId || !getAccessToken()) return Promise.resolve([]);
  if (!force && Array.isArray(state.columnsByBoard[boardId])) {
    return Promise.resolve(state.columnsByBoard[boardId]);
  }
  if (loadingColumns.has(boardId)) {
    return Promise.resolve(state.columnsByBoard[boardId] || []);
  }

  loadingColumns.add(boardId);

  return fetchBoardColumns(workspaceId, boardId)
    .then((data) => {
      const fetched = Array.isArray(data?.columns) ? data.columns : [];
      const pending = pendingOperations(workspaceId, 'board_column');
      const pendingIds = new Set(pending.map((operation) => operation.entityId));
      const deletedIds = new Set(
        pending
          .filter((operation) => operation.operation === 'delete')
          .map((operation) => operation.entityId),
      );

      const cached = state.columnsByBoard[boardId] || [];
      const localById = new Map(
        cached
          .filter(
            (column) => pendingIds.has(column.id) && !deletedIds.has(column.id),
          )
          .map((column) => [column.id, column]),
      );
      const merged = fetched
        .filter((column) => !deletedIds.has(column.id))
        .map((column) => ({ ...column, ...(localById.get(column.id) || {}) }));

      const fetchedIds = new Set(fetched.map((column) => column.id));
      for (const column of cached) {
        if (
          pendingIds.has(column.id) &&
          !deletedIds.has(column.id) &&
          !fetchedIds.has(column.id)
        ) {
          merged.push(column);
        }
      }

      setLocalColumns(boardId, merged);
      return merged;
    })
    .catch(() => state.columnsByBoard[boardId] || [])
    .finally(() => {
      loadingColumns.delete(boardId);
    });
}

/** Merge boards and columns pulled from the sync change feed. */
export function applyRemoteChanges(workspaceId, changes) {
  if (!workspaceId) return state;
  if (state.workspaceId && state.workspaceId !== workspaceId) return state;
  if (!Array.isArray(changes) || changes.length === 0) return state;

  const pendingBoards = new Set(
    pendingOperations(workspaceId, 'board').map((operation) => operation.entityId),
  );
  const pendingColumns = new Set(
    pendingOperations(workspaceId, 'board_column').map(
      (operation) => operation.entityId,
    ),
  );

  let boards = state.boards;
  let columnsByBoard = state.columnsByBoard;
  let changed = false;

  for (const change of changes) {
    if (!change?.entity_id) continue;

    if (change.entity_type === 'board') {
      const id = change.entity_id;

      if (change.operation === 'delete') {
        const remaining = boards.filter((board) => board.id !== id);
        if (remaining.length !== boards.length) {
          boards = remaining;
          if (columnsByBoard[id]) {
            columnsByBoard = { ...columnsByBoard };
            delete columnsByBoard[id];
          }
          changed = true;
        }
        continue;
      }

      const payload = change.payload;
      if (!payload || payload.id !== id || pendingBoards.has(id)) continue;

      const existing = boards.find((board) => board.id === id);
      boards = existing
        ? boards.map((board) => (board.id === id ? { ...board, ...payload } : board))
        : [payload, ...boards];
      changed = true;
      continue;
    }

    if (change.entity_type === 'board_column') {
      const id = change.entity_id;

      if (change.operation === 'delete') {
        let removed = false;
        const next = {};
        for (const [boardId, columns] of Object.entries(columnsByBoard)) {
          const filtered = columns.filter((column) => column.id !== id);
          if (filtered.length !== columns.length) removed = true;
          next[boardId] = filtered;
        }
        if (removed) {
          columnsByBoard = next;
          changed = true;
        }
        continue;
      }

      const payload = change.payload;
      if (!payload || payload.id !== id || pendingColumns.has(id)) continue;

      const boardId = payload.board_id;
      if (!boardId) continue;

      const current = columnsByBoard[boardId] || [];
      const existing = current.find((column) => column.id === id);
      const nextColumns = existing
        ? current.map((column) =>
            column.id === id ? { ...column, ...payload } : column,
          )
        : [...current, payload];

      columnsByBoard = { ...columnsByBoard, [boardId]: nextColumns };
      changed = true;
    }
  }

  if (!changed) return state;

  setState({ boards, columnsByBoard, workspaceId: state.workspaceId || workspaceId });
  saveCache(state.workspaceId || workspaceId, boards, columnsByBoard);
  return state;
}

/* ------------------------------------------------------------- Local writes */

function queueBoardChange(entityType, entityId, operation, payload, baseVersion) {
  const workspaceId = state.workspaceId || getWorkspaceSnapshot().id;
  if (!workspaceId) return null;

  const entry = enqueueSyncOperation({
    workspaceId,
    entityType,
    entityId,
    operation,
    ...(baseVersion ? { baseVersion } : null),
    ...(payload ? { payload } : null),
  });
  scheduleSync();
  return entry;
}

function ensureWorkspace(workspaceId) {
  if (state.workspaceId !== workspaceId) setState({ workspaceId });
}

/** Create a board locally, then queue it for the next sync. */
export function createBoardLocal({
  title = '',
  description = null,
  kind = 'kanban',
} = {}) {
  const workspace = getWorkspaceSnapshot();
  if (!workspace.id) {
    return { ok: false, message: 'No active workspace.' };
  }

  const clean = title.trim();
  if (!clean) return { ok: false, message: 'A board needs a name.' };

  ensureWorkspace(workspace.id);

  const board = {
    id: uuidv4(),
    workspace_id: workspace.id,
    title: clean,
    description,
    kind,
    version: 1,
  };

  upsertLocalBoard(board);
  setLocalColumns(board.id, []);

  if (getAccessToken()) {
    queueBoardChange('board', board.id, 'upsert', {
      title: clean,
      description,
      kind,
    });
  }

  return { ok: true, board };
}

/** Rename a board. `title` is the only name field the API accepts. */
export function renameBoard(boardId, title) {
  const board = state.boards.find((item) => item.id === boardId);
  if (!board) return Promise.resolve({ ok: false, message: 'Board not found.' });

  const clean = (title ?? '').trim();
  if (!clean) return Promise.resolve({ ok: false, message: 'A board needs a name.' });

  const updated = { ...board, title: clean };
  upsertLocalBoard(updated);

  if (!getAccessToken()) return Promise.resolve({ ok: true, board: updated, queued: true });

  queueBoardChange('board', boardId, 'upsert', { title: clean }, board.version);
  return Promise.resolve({ ok: true, board: updated });
}

/** Archive a board: it leaves this device now and the server on next sync. */
export function archiveBoard(boardId) {
  const board = state.boards.find((item) => item.id === boardId);
  if (!board) return Promise.resolve({ ok: false, message: 'Board not found.' });

  removeLocalBoard(boardId);

  const workspaceId = state.workspaceId || getWorkspaceSnapshot().id;
  if (!workspaceId || !getAccessToken()) {
    return Promise.resolve({ ok: true, queued: true });
  }

  queueBoardChange('board', boardId, 'delete', null, board.version);
  return Promise.resolve({ ok: true });
}

/** Add a column to a board, locally first. */
export function addBoardColumn(boardId, { title = '', position = 0 } = {}) {
  const workspaceId = state.workspaceId || getWorkspaceSnapshot().id;
  const clean = (title ?? '').trim();

  if (!workspaceId || !boardId) {
    return Promise.resolve({ ok: false, message: 'No active board.' });
  }
  if (!clean) return Promise.resolve({ ok: false, message: 'A column needs a name.' });

  ensureWorkspace(workspaceId);

  const column = {
    id: uuidv4(),
    workspace_id: workspaceId,
    board_id: boardId,
    title: clean,
    position,
    version: 1,
  };

  upsertLocalColumn(boardId, column);

  if (!getAccessToken()) return Promise.resolve({ ok: true, column, queued: true });

  queueBoardChange('board_column', column.id, 'upsert', {
    board_id: boardId,
    title: clean,
    position,
  });
  return Promise.resolve({ ok: true, column });
}

registerSyncEntityHandlers('board', { applyRemoteChanges });
registerSyncEntityHandlers('board_column', { applyRemoteChanges });
