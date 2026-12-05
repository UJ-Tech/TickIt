import { Platform } from 'react-native';

import {
  getAccessToken,
  getRefreshToken,
  readStoredSession,
  writeStoredSession,
} from './session';

/**
 * Client for the Tickit Express backend in `backend/`.
 *
 * Start the API with `cd backend && npm run dev`, then point the app at it
 * with `EXPO_PUBLIC_API_URL` (defaults to localhost:4000, or 10.0.2.2 on the
 * Android emulator). Requests are authenticated with the Bearer token from
 * `src/api/session.js`.
 */
const DEFAULT_BASE = Platform.select({
  android: 'http://10.0.2.2:4000',
  default: 'http://localhost:4000',
});

export const API_BASE_URL = (
  process.env.EXPO_PUBLIC_API_URL || DEFAULT_BASE
).replace(/\/+$/, '');

const TIMEOUT_MS = 15000;

export class ApiError extends Error {
  constructor(message, { status = 0, code = 'request_failed' } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

async function request(
  path,
  {
    method = 'GET',
    body,
    token,
    auth = true,
    timeout = TIMEOUT_MS,
    retried = false,
  } = {},
) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  const accessToken = token ?? (auth ? getAccessToken() : null);

  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        ...(body ? { 'Content-Type': 'application/json' } : null),
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : null),
      },
      body,
    });

    const text = await response.text();
    let data = null;

    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        data = null;
      }
    }

    if (!response.ok) {
      if (response.status === 401 && auth && !retried) {
        const refreshedToken = await refreshAccessToken();

        if (refreshedToken) {
          return request(path, {
            method,
            body,
            token: refreshedToken,
            auth,
            timeout,
            retried: true,
          });
        }
      }

      const message =
        data?.error?.message ||
        `The Tickit server rejected the request (${response.status}).`;

      throw new ApiError(message, {
        status: response.status,
        code: data?.error?.code || 'request_failed',
      });
    }

    return data;
  } catch (error) {
    if (error instanceof ApiError) throw error;

    if (error?.name === 'AbortError') {
      throw new ApiError('The Tickit server took too long to respond.', {
        code: 'timeout',
      });
    }

    throw new ApiError(
      `Cannot reach the Tickit server at ${API_BASE_URL}. Is the backend running?`,
      { code: 'network_error' },
    );
  } finally {
    clearTimeout(timer);
  }
}

let refreshing = null;

/**
 * Exchange the stored refresh token for a fresh access token and persist it.
 * Returns the new access token, or null when the session cannot be refreshed.
 * Concurrent 401s share one refresh request.
 */
async function refreshAccessToken() {
  const storedRefreshToken = getRefreshToken();
  if (!storedRefreshToken) return null;
  if (refreshing) return refreshing;

  refreshing = (async () => {
    try {
      const data = await refreshSession(storedRefreshToken);
      const session = data?.session;

      if (!session?.accessToken) return null;

      const stored = await readStoredSession();
      await writeStoredSession({
        ...(stored || {}),
        accessToken: session.accessToken,
        refreshToken: session.refreshToken || storedRefreshToken,
        expiresAt: session.expiresAt ?? stored?.expiresAt ?? null,
        user: data.user ?? stored?.user ?? null,
      });

      return session.accessToken;
    } catch {
      return null;
    } finally {
      refreshing = null;
    }
  })();

  return refreshing;
}

const json = (payload) => JSON.stringify(payload);

/* ------------------------------------------------------------------ Health */

export function fetchHealth() {
  return request('/api/health', { auth: false, timeout: 4000 });
}

/* -------------------------------------------------------------------- Auth */

export function signUp({ email, password }) {
  return request('/api/auth/signup', {
    method: 'POST',
    body: json({ email, password }),
    auth: false,
  });
}

export function signIn({ email, password }) {
  return request('/api/auth/login', {
    method: 'POST',
    body: json({ email, password }),
    auth: false,
  });
}

export function signOut() {
  return request('/api/auth/logout', { method: 'POST' });
}

export function refreshSession(refreshToken) {
  return request('/api/auth/refresh', {
    method: 'POST',
    body: json({ refreshToken }),
    auth: false,
  });
}

export function fetchCurrentUser() {
  return request('/api/auth/me');
}

/* ------------------------------------------------------------- Preferences */

export function updateProfile(updates) {
  return request('/api/me/profile', { method: 'PATCH', body: json(updates) });
}

export function fetchPreferences() {
  return request('/api/me/preferences');
}

export function updatePreferences(updates) {
  return request('/api/me/preferences', {
    method: 'PATCH',
    body: json(updates),
  });
}

/* -------------------------------------------------------------- Workspaces */

export function fetchWorkspaces() {
  return request('/api/workspaces');
}

export function createWorkspace(workspace) {
  return request('/api/workspaces', { method: 'POST', body: json(workspace) });
}

export function fetchWorkspace(workspaceId) {
  return request(`/api/workspaces/${encodeURIComponent(workspaceId)}`);
}

export function updateWorkspace(workspaceId, updates) {
  return request(`/api/workspaces/${encodeURIComponent(workspaceId)}`, {
    method: 'PATCH',
    body: json(updates),
  });
}

/* ----------------------------------------------------------------- Invites */

export function fetchWorkspaceInvites(workspaceId) {
  return request(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/invites`,
  );
}

export function createWorkspaceInvite(workspaceId, invite) {
  return request(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/invites`,
    { method: 'POST', body: json(invite) },
  );
}

export function acceptWorkspaceInvite(token) {
  return request('/api/invites/accept', {
    method: 'POST',
    body: json({ token }),
  });
}

/* ------------------------------------------------------------------ Boards */

export function fetchBoards(workspaceId) {
  return request(`/api/workspaces/${encodeURIComponent(workspaceId)}/boards`);
}

export function createBoard(workspaceId, board) {
  return request(`/api/workspaces/${encodeURIComponent(workspaceId)}/boards`, {
    method: 'POST',
    body: json(board),
  });
}

export function updateBoard(workspaceId, boardId, updates) {
  return request(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/boards/${encodeURIComponent(boardId)}`,
    { method: 'PATCH', body: json(updates) },
  );
}

export function deleteBoard(workspaceId, boardId) {
  return request(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/boards/${encodeURIComponent(boardId)}`,
    { method: 'DELETE' },
  );
}

export function fetchBoardColumns(workspaceId, boardId) {
  return request(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/boards/${encodeURIComponent(boardId)}/columns`,
  );
}

export function createBoardColumn(workspaceId, boardId, column) {
  return request(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/boards/${encodeURIComponent(boardId)}/columns`,
    { method: 'POST', body: json(column) },
  );
}

export function updateBoardColumn(workspaceId, boardId, columnId, updates) {
  return request(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/boards/${encodeURIComponent(boardId)}/columns/${encodeURIComponent(columnId)}`,
    { method: 'PATCH', body: json(updates) },
  );
}

export function deleteBoardColumn(workspaceId, boardId, columnId) {
  return request(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/boards/${encodeURIComponent(boardId)}/columns/${encodeURIComponent(columnId)}`,
    { method: 'DELETE' },
  );
}

/* ------------------------------------------------------------------- Notes */

export function fetchNotes(workspaceId) {
  return request(`/api/workspaces/${encodeURIComponent(workspaceId)}/notes`);
}

export function fetchNote(workspaceId, noteId) {
  return request(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/notes/${encodeURIComponent(noteId)}`,
  );
}

export function createNote(workspaceId, note) {
  return request(`/api/workspaces/${encodeURIComponent(workspaceId)}/notes`, {
    method: 'POST',
    body: json(note),
  });
}

export function updateNote(workspaceId, noteId, updates) {
  return request(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/notes/${encodeURIComponent(noteId)}`,
    { method: 'PATCH', body: json(updates) },
  );
}

export function deleteNote(workspaceId, noteId) {
  return request(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/notes/${encodeURIComponent(noteId)}`,
    { method: 'DELETE' },
  );
}

/* ---------------------------------------------------------------- Comments */

export function fetchTaskComments(workspaceId, taskId) {
  return request(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/tasks/${encodeURIComponent(taskId)}/comments`,
  );
}

export function createTaskComment(workspaceId, taskId, comment) {
  return request(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/tasks/${encodeURIComponent(taskId)}/comments`,
    { method: 'POST', body: json(comment) },
  );
}

export function updateTaskComment(workspaceId, taskId, commentId, updates) {
  return request(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/tasks/${encodeURIComponent(taskId)}/comments/${encodeURIComponent(commentId)}`,
    { method: 'PATCH', body: json(updates) },
  );
}

export function deleteTaskComment(workspaceId, taskId, commentId) {
  return request(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/tasks/${encodeURIComponent(taskId)}/comments/${encodeURIComponent(commentId)}`,
    { method: 'DELETE' },
  );
}

/* -------------------------------------------------------------------- Sync */

export function pushSync(workspaceId, operations) {
  return request(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/sync/push`,
    { method: 'POST', body: json({ operations }) },
  );
}

export function pullSync(workspaceId, { cursor = 0, limit = 100 } = {}) {
  return request(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/sync/pull?cursor=${encodeURIComponent(cursor)}&limit=${encodeURIComponent(limit)}`,
  );
}

export function fetchSyncConflicts(workspaceId, status = 'open') {
  return request(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/sync/conflicts?status=${encodeURIComponent(status)}`,
  );
}

export function resolveSyncConflict(workspaceId, conflictId, payload) {
  return request(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/sync/conflicts/${encodeURIComponent(conflictId)}/resolve`,
    { method: 'POST', body: json(payload) },
  );
}

/* ------------------------------------------------------------------- Tasks */

export function fetchTasks(workspaceId) {
  return request(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/tasks`,
  );
}

export function createTask(workspaceId, task) {
  return request(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/tasks`,
    { method: 'POST', body: json(task) },
  );
}

export function updateTask(workspaceId, taskId, updates) {
  return request(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/tasks/${encodeURIComponent(taskId)}`,
    { method: 'PATCH', body: json(updates) },
  );
}

export function deleteTask(workspaceId, taskId) {
  return request(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/tasks/${encodeURIComponent(taskId)}`,
    { method: 'DELETE' },
  );
}
