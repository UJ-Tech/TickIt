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

// Render's free tier can pause the API after ~15 minutes idle. Waking up can
// take most of a minute, so the timeout is deliberately generous and a single
// safe read is retried below.
const TIMEOUT_MS = 35000;
const WAKE_RETRY_DELAY_MS = 1500;

// A short 429 is worth absorbing for a safe read; anything longer is surfaced
// so the UI can say "try again in N minutes" instead of freezing.
const MAX_RATE_RETRIES = 2;
const MAX_RATE_WAIT_SECONDS = 10;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const backoffSeconds = (attempt) => Math.min(4, 0.5 * 2 ** attempt);

/** Seconds the server asked us to wait, from Retry-After or RateLimit-Reset. */
function retryAfterSeconds(response) {
  const header = response.headers?.get?.('Retry-After');

  if (header != null && header !== '') {
    const seconds = Number(header);
    if (Number.isFinite(seconds) && seconds >= 0) return Math.ceil(seconds);

    const date = Date.parse(header);
    if (!Number.isNaN(date)) {
      return Math.max(0, Math.ceil((date - Date.now()) / 1000));
    }
  }

  const reset = Number(response.headers?.get?.('RateLimit-Reset'));
  return Number.isFinite(reset) && reset >= 0 ? Math.ceil(reset) : 0;
}

const formatWait = (seconds) =>
  seconds >= 60 ? `${Math.ceil(seconds / 60)} min` : `${seconds}s`;

export class ApiError extends Error {
  constructor(
    message,
    { status = 0, code = 'request_failed', retryAfter = null } = {},
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.retryAfter = retryAfter;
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
    rateAttempt = 0,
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

      if (response.status === 429) {
        const wait = retryAfterSeconds(response);
        const reReadable = method === 'GET';

        if (
          reReadable &&
          rateAttempt < MAX_RATE_RETRIES &&
          wait <= MAX_RATE_WAIT_SECONDS
        ) {
          await sleep((wait || backoffSeconds(rateAttempt)) * 1000);
          return request(path, {
            method,
            body,
            token,
            auth,
            timeout,
            retried,
            rateAttempt: rateAttempt + 1,
          });
        }

        throw new ApiError(
          wait
            ? `The Tickit server is busy. Try again in ${formatWait(wait)}.`
            : 'The Tickit server is busy. Try again in a moment.',
          { status: 429, code: 'rate_limited', retryAfter: wait || null },
        );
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

    // A GET/HEAD has no side effects, so waking the server is worth one more
    // attempt. Writes are never retried: a duplicate is worse than a timeout.
    const safeToRetry = (method === 'GET' || method === 'HEAD') && !retried;

    if (safeToRetry) {
      await sleep(WAKE_RETRY_DELAY_MS);
      return request(path, {
        method,
        body,
        token,
        auth,
        timeout,
        retried: true,
        rateAttempt,
      });
    }

    if (error?.name === 'AbortError') {
      throw new ApiError(
        'The Tickit server is taking longer than usual to respond. It may be waking up — please try again in a moment.',
        { code: 'timeout' },
      );
    }

    throw new ApiError(
      `Cannot reach the Tickit server at ${API_BASE_URL}. It may be waking up; please try again in a moment.`,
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

export function signUp({ email, password, name }) {
  return request('/api/auth/signup', {
    method: 'POST',
    body: json({ email, password, ...(name ? { name } : null) }),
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

export function fetchGoogleOAuthUrl(redirectTo) {
  const qs = redirectTo ? `?redirectTo=${encodeURIComponent(redirectTo)}` : '';
  return request(`/api/auth/oauth/google${qs}`, { auth: false });
}

/** Ask the API to email a password-recovery link. Always resolves generically. */
export function requestPasswordReset({ email, redirectTo }) {
  return request('/api/auth/forgot-password', {
    method: 'POST',
    body: json({ email, ...(redirectTo ? { redirectTo } : null) }),
    auth: false,
  });
}

/**
 * Set a new password using the recovery access token from the emailed link.
 * The token is passed explicitly: the user is not signed in at this point.
 */
export function resetPassword(accessToken, { password }) {
  return request('/api/auth/reset-password', {
    method: 'POST',
    body: json({ password }),
    token: accessToken,
  });
}

/** Change the password of the signed-in account (requires the current one). */
export function changePassword({ currentPassword, newPassword }) {
  return request('/api/auth/change-password', {
    method: 'POST',
    body: json({ currentPassword, newPassword }),
  });
}

/* ------------------------------------------------------------- Preferences */

export function fetchProfile() {
  return request('/api/me/profile');
}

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

/* ------------------------------------------------- Exports & Deletion */

export function createExport(format = 'json') {
  return request('/api/me/exports', {
    method: 'POST',
    body: json({ format }),
  });
}

export function fetchExports() {
  return request('/api/me/exports');
}

export function fetchAccountDeletion() {
  return request('/api/me/delete');
}

export function scheduleAccountDeletion({ reason = null } = {}) {
  return request('/api/me/delete', {
    method: 'POST',
    body: json({ reason }),
  });
}

export function cancelAccountDeletion() {
  return request('/api/me/delete/cancel', { method: 'POST' });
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

export function fetchWorkspaceMembers(workspaceId) {
  return request(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/members`,
  );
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

/* --------------------------------------------------- Devices & Notifications */

export function registerDevice(device) {
  return request('/api/me/devices', { method: 'POST', body: json(device) });
}

export function removeDevice(deviceId) {
  return request(`/api/me/devices/${encodeURIComponent(deviceId)}`, {
    method: 'DELETE',
  });
}

export function fetchNotifications({ unread = false } = {}) {
  return request(
    `/api/me/notifications${unread ? '?unread=true' : ''}`,
  );
}

export function markNotificationRead(notificationId) {
  return request(
    `/api/me/notifications/${encodeURIComponent(notificationId)}/read`,
    { method: 'POST' },
  );
}

export function markAllNotificationsRead() {
  return request('/api/me/notifications/read-all', { method: 'POST' });
}

/* ---------------------------------------------------- Channels & Messages */

export function fetchChannels(workspaceId) {
  return request(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/channels`,
  );
}

export function createChannel(workspaceId, channel) {
  return request(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/channels`,
    { method: 'POST', body: json(channel) },
  );
}

export function fetchMessages(workspaceId, channelId) {
  return request(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/channels/${encodeURIComponent(channelId)}/messages`,
  );
}

export function sendMessage(workspaceId, channelId, message) {
  return request(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/channels/${encodeURIComponent(channelId)}/messages`,
    { method: 'POST', body: json(message) },
  );
}

/* ------------------------------------------------------------------- Rules */

export function fetchRules(workspaceId) {
  return request(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/rules`,
  );
}

export function createRule(workspaceId, rule) {
  return request(`/api/workspaces/${encodeURIComponent(workspaceId)}/rules`, {
    method: 'POST',
    body: json(rule),
  });
}

export function updateRule(workspaceId, ruleId, updates) {
  return request(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/rules/${encodeURIComponent(ruleId)}`,
    { method: 'PATCH', body: json(updates) },
  );
}

export function deleteRule(workspaceId, ruleId) {
  return request(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/rules/${encodeURIComponent(ruleId)}`,
    { method: 'DELETE' },
  );
}

export function fetchRuleRuns(workspaceId, ruleId) {
  return request(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/rules/${encodeURIComponent(ruleId)}/runs`,
  );
}

export function runRule(workspaceId, ruleId, payload = {}) {
  return request(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/rules/${encodeURIComponent(ruleId)}/run`,
    { method: 'POST', body: json(payload) },
  );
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

/* ------------------------------------------------------------------ Files */

export function fetchFiles(workspaceId) {
  return request(`/api/workspaces/${encodeURIComponent(workspaceId)}/files`);
}

export function createFileUploadUrl(workspaceId, fileMeta) {
  return request(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/files/upload-url`,
    { method: 'POST', body: json(fileMeta) },
  );
}

export function getFileDownloadUrl(workspaceId, fileId) {
  return request(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/files/${encodeURIComponent(fileId)}/download-url`,
  );
}

export function createFile(workspaceId, file) {
  return request(`/api/workspaces/${encodeURIComponent(workspaceId)}/files`, {
    method: 'POST',
    body: json(file),
  });
}

export function deleteFile(workspaceId, fileId) {
  return request(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/files/${encodeURIComponent(fileId)}`,
    { method: 'DELETE' },
  );
}

/* ----------------------------------------------------------------- Search */

export function searchWorkspace(workspaceId, { q, limit = 20 } = {}) {
  return request(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/search?q=${encodeURIComponent(q)}&limit=${encodeURIComponent(limit)}`,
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

/* --------------------------------------------------------------- Checklists */

export function fetchChecklists(workspaceId, noteId) {
  return request(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/notes/${encodeURIComponent(noteId)}/checklists`,
  );
}

export function createChecklistItem(workspaceId, noteId, item) {
  return request(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/notes/${encodeURIComponent(noteId)}/checklists`,
    { method: 'POST', body: json(item) },
  );
}

export function updateChecklistItem(workspaceId, noteId, itemId, updates) {
  return request(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/notes/${encodeURIComponent(noteId)}/checklists/${encodeURIComponent(itemId)}`,
    { method: 'PATCH', body: json(updates) },
  );
}

export function deleteChecklistItem(workspaceId, noteId, itemId) {
  return request(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/notes/${encodeURIComponent(noteId)}/checklists/${encodeURIComponent(itemId)}`,
    { method: 'DELETE' },
  );
}

/* ---------------------------------------------------------------- Approvals */

export function fetchApprovals(workspaceId, status) {
  const qs = status ? `?status=${encodeURIComponent(status)}` : '';
  return request(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/approvals${qs}`,
  );
}

export function createApproval(workspaceId, approval) {
  return request(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/approvals`,
    { method: 'POST', body: json(approval) },
  );
}

export function decideApproval(workspaceId, approvalId, decision) {
  return request(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/approvals/${encodeURIComponent(approvalId)}/decide`,
    { method: 'POST', body: json(decision) },
  );
}

/* ----------------------------------------------------------- Focus Sessions */

export function fetchFocusSessions(workspaceId, { mine = false } = {}) {
  const qs = mine ? '?mine=true' : '';
  return request(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/focus-sessions${qs}`,
  );
}

export function createFocusSession(workspaceId, session) {
  return request(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/focus-sessions`,
    { method: 'POST', body: json(session) },
  );
}

export function updateFocusSession(workspaceId, sessionId, updates) {
  return request(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/focus-sessions/${encodeURIComponent(sessionId)}`,
    { method: 'PATCH', body: json(updates) },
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
