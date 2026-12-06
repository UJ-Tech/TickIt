import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

import {
  acceptWorkspaceInvite,
  createWorkspace as createWorkspaceRequest,
  fetchWorkspaces,
  updateWorkspace,
} from '../api/client';
import { getAccessToken } from '../api/session';

/**
 * Session store for the active workspace.
 *
 * When signed in, the list is hydrated from the backend and the first
 * accessible workspace becomes active so task calls have a workspace id.
 * Workspace choices (mode, accent, cadence, beacon, invites) live in the
 * workspace row: `kind` for the mode and the `settings` JSON for the rest, so
 * they are patched through the API and survive a reload.
 */

const DEFAULT_WORKSPACE = {
  id: null,
  name: 'Personal',
  mode: 'solo', // solo | team
  accent: 'amber',
  cadence: '45', // 25 | 45 | 50
  beacon: true,
  invites: [],
  configured: false,
};

const DEFAULT_STATE = {
  ...DEFAULT_WORKSPACE,
  workspaces: [],
  ready: false,
  syncState: 'idle', // idle | syncing | synced | offline
  error: null,
};

const WORKSPACE_CACHE_KEY = 'tickit.workspace.v1';

let state = { ...DEFAULT_STATE };

const listeners = new Set();

function emit() {
  for (const listener of listeners) listener();
}

function setState(patch) {
  state = { ...state, ...patch };
  emit();
  if (state.id) {
    const cached = {
      id: state.id,
      name: state.name,
      mode: state.mode,
      accent: state.accent,
      cadence: state.cadence,
      beacon: state.beacon,
      invites: state.invites,
      configured: state.configured,
      workspaces: state.workspaces,
    };
    AsyncStorage.setItem(WORKSPACE_CACHE_KEY, JSON.stringify(cached)).catch(() => {});
  }
}

export function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getWorkspaceSnapshot() {
  return state;
}

export function useWorkspace() {
  return useSyncExternalStore(
    subscribe,
    getWorkspaceSnapshot,
    getWorkspaceSnapshot,
  );
}

/** Backend workspace row → the shape the screens use. */
export function workspaceFromRemote(workspace) {
  const settings = workspace.settings || {};

  return {
    id: workspace.id,
    name: workspace.name || 'Workspace',
    mode: workspace.kind === 'personal' ? 'solo' : 'team',
    accent: settings.accent || 'amber',
    cadence: String(settings.cadence || '45'),
    beacon: settings.beacon === undefined ? true : Boolean(settings.beacon),
    invites: Array.isArray(settings.invites) ? settings.invites : [],
    configured: settings.configured === undefined ? true : Boolean(settings.configured),
  };
}

/** App-side workspace patch → backend PATCH body. */
function remotePatch(patch) {
  const body = {};

  if (patch.name !== undefined) body.name = patch.name;
  if (patch.mode !== undefined) {
    body.kind = patch.mode === 'solo' ? 'personal' : 'team';
  }

  const settings = {};
  for (const key of ['accent', 'cadence', 'beacon', 'invites', 'configured']) {
    if (patch[key] !== undefined) settings[key] = patch[key];
  }
  if (Object.keys(settings).length > 0) body.settings = settings;

  return body;
}

let hydrating = null;

/** Load the signed-in user's workspaces from the backend. */
export function hydrateWorkspaces({ force = false } = {}) {
  if (!getAccessToken()) {
    return Promise.resolve(getWorkspaceSnapshot());
  }

  if (hydrating && !force) return hydrating;
  if (state.ready && !force) return Promise.resolve(getWorkspaceSnapshot());

  hydrating = (async () => {
    let cached = null;
    if (!force && !state.id) {
      try {
        const raw = await AsyncStorage.getItem(WORKSPACE_CACHE_KEY);
        cached = raw ? JSON.parse(raw) : null;
      } catch {
        cached = null;
      }
    }

    if (cached?.id) {
      setState({ ...cached, ready: true, syncState: 'idle', error: null });
      hydrating = null;
      void hydrateWorkspaces({ force: true });
      return getWorkspaceSnapshot();
    }

    setState({ syncState: 'syncing' });

    try {
      const data = await fetchWorkspaces();
      const workspaces = (data?.workspaces ?? []).map(workspaceFromRemote);
      const current =
        workspaces.find((workspace) => workspace.id === state.id) ??
        workspaces[0] ??
        null;

      setState({
        workspaces,
        id: current?.id ?? null,
        name: current?.name ?? state.name,
        mode: current?.mode ?? state.mode,
        accent: current?.accent ?? state.accent,
        cadence: current?.cadence ?? state.cadence,
        beacon: current?.beacon ?? state.beacon,
        invites: current?.invites ?? state.invites,
        configured: current?.configured ?? state.configured,
        ready: true,
        syncState: 'synced',
      });
    } catch (error) {
      // Keep the screen usable offline, but leave a trace: a silent catch here
      // hides server-side problems (CORS, RLS, missing migrations) completely.
      console.warn('Workspace sync failed:', error?.message || error);
      setState({ ready: true, syncState: 'offline', error: error?.message || null });
    } finally {
      hydrating = null;
    }

    return getWorkspaceSnapshot();
  })();

  return hydrating;
}

/**
 * Create a workspace owned by the signed-in user and make it active.
 * Demo sessions create it locally so the rest of the app still works.
 */
export async function createWorkspace(choices = {}) {
  const name = (choices.name ?? '').trim() || 'My Workspace';
  const mode = choices.mode === 'solo' ? 'solo' : 'team';
  const local = {
    id: null,
    name,
    mode,
    accent: choices.accent || 'amber',
    cadence: String(choices.cadence || '45'),
    beacon: choices.beacon === undefined ? true : Boolean(choices.beacon),
    invites: Array.isArray(choices.invites) ? [...choices.invites] : [],
    configured: choices.configured === undefined ? true : Boolean(choices.configured),
  };

  if (!getAccessToken()) {
    setState({ ...local, syncState: 'idle', error: null });
    return getWorkspaceSnapshot();
  }

  setState({ syncState: 'syncing', error: null });

  try {
    const data = await createWorkspaceRequest({
      name,
      kind: mode === 'solo' ? 'personal' : 'team',
      settings: {
        accent: local.accent,
        cadence: local.cadence,
        beacon: local.beacon,
        invites: local.invites,
        configured: local.configured,
      },
    });

    const created = workspaceFromRemote(data.workspace);

    setState({
      ...created,
      workspaces: [...state.workspaces, created],
      ready: true,
      syncState: 'synced',
      error: null,
    });
  } catch (error) {
    console.warn('Workspace create failed:', error?.message || error);
    setState({
      syncState: 'offline',
      // Keep showing the space the user asked for (Personal by default)
      // instead of a stale name, even though the server write failed.
      name: state.id ? state.name : local.name,
      mode: state.id ? state.mode : local.mode,
      error: error?.message || 'Unable to create the workspace.',
    });
  }

  return getWorkspaceSnapshot();
}

let ensuringPersonal = null;

/**
 * Personal by default: an account with no space yet gets one made for it, so a
 * new user can capture a task straight away. Team spaces stay opt-in from the
 * workspace switcher.
 */
export function ensurePersonalWorkspace() {
  // Only a real account qualifies; demo sessions keep their seeded space.
  if (!getAccessToken()) {
    return Promise.resolve(getWorkspaceSnapshot());
  }

  if (state.workspaces.length > 0) {
    return Promise.resolve(getWorkspaceSnapshot());
  }

  if (ensuringPersonal) return ensuringPersonal;

  ensuringPersonal = createWorkspace({
    name: 'Personal',
    mode: 'solo',
    configured: true,
  }).finally(() => {
    ensuringPersonal = null;
  });

  return ensuringPersonal;
}

/**
 * Accept an invite code and make the joined workspace active.
 * Returns `{ ok, message }` so the join screen can show the server reason.
 */
export async function joinWorkspace(token) {
  const trimmed = (token ?? '').trim();

  if (!trimmed) {
    return { ok: false, message: 'Enter the invite code you were given.' };
  }

  if (!getAccessToken()) {
    return { ok: false, message: 'Sign in to accept this invite.' };
  }

  setState({ syncState: 'syncing', error: null });

  try {
    const data = await acceptWorkspaceInvite(trimmed);
    await hydrateWorkspaces({ force: true });
    if (data?.workspaceId) selectWorkspace(data.workspaceId);
    setState({ syncState: 'synced', error: null });
    return { ok: true };
  } catch (error) {
    const message = error?.message || 'Unable to accept that invite.';
    setState({ syncState: 'synced', error: message });
    return { ok: false, message };
  }
}

/** Re-pull workspaces after a failed load or create. */
export function retryWorkspaceSync() {
  return hydrateWorkspaces({ force: true });
}

/** Make another hydrated workspace the active one. */
export function selectWorkspace(id) {
  const workspace = state.workspaces.find((item) => item.id === id);
  if (!workspace) return getWorkspaceSnapshot();

  setState({
    id: workspace.id,
    name: workspace.name,
    mode: workspace.mode,
    accent: workspace.accent,
    cadence: workspace.cadence,
    beacon: workspace.beacon,
    invites: workspace.invites,
    configured: workspace.configured,
  });

  return getWorkspaceSnapshot();
}

/**
 * Persist a workspace change (name, mode, accent, cadence, beacon, invites).
 * Local demo workspaces only update on device; real ones are patched and the
 * response becomes the new source of truth.
 */
export async function saveWorkspaceSettings(patch = {}) {
  const current = getWorkspaceSnapshot();
  const remote = Boolean(current.id && getAccessToken());

  setState({
    ...patch,
    syncState: remote ? 'syncing' : 'idle',
  });

  if (!remote) return getWorkspaceSnapshot();

  try {
    const data = await updateWorkspace(current.id, remotePatch(patch));
    const saved = data?.workspace
      ? workspaceFromRemote(data.workspace)
      : getWorkspaceSnapshot();

    setState({
      ...saved,
      workspaces: state.workspaces.map((item) =>
        item.id === saved.id ? saved : item,
      ),
      syncState: 'synced',
    });
  } catch (error) {
    setState({
      syncState: 'offline',
      error: error?.message || 'Unable to save the workspace settings.',
    });
  }

  return getWorkspaceSnapshot();
}

/**
 * Commit the setup screen choices.
 * An empty name falls back to a friendly default so the app never shows a
 * blank workspace chip.
 */
export function completeWorkspaceSetup(choices = {}) {
  const name = (choices.name ?? state.name ?? '').trim() || 'My Workspace';
  const patch = {
    ...choices,
    name,
    invites: choices.invites ? [...choices.invites] : state.invites,
    configured: choices.configured ?? true,
  };

  // A brand-new account has no workspace yet, so setup creates the first one.
  if (!state.id) return createWorkspace(patch);

  return saveWorkspaceSettings(patch);
}

/** Test/demo helper: restore the seeded workspace. */
export function resetWorkspace() {
  state = { ...DEFAULT_STATE };
  emit();
  AsyncStorage.removeItem(WORKSPACE_CACHE_KEY).catch(() => {});
}
