import { useSyncExternalStore } from 'react';

import { fetchWorkspaceMembers } from '../api/client';
import { getAccessToken } from '../api/session';

/**
 * Shared workspace directory for task assignment and collaboration surfaces.
 * It is keyed by workspace so switching spaces cannot leak a prior team's
 * names into the current one.
 */
const INITIAL = {
  workspaceId: null,
  members: [],
  ready: false,
  syncState: 'idle',
  error: null,
};

let state = { ...INITIAL };
let hydrating = null;
const listeners = new Set();

function emit() {
  for (const listener of listeners) listener();
}

function setState(patch) {
  state = { ...state, ...patch };
  emit();
}

export function useMembers() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => state,
    () => state,
  );
}

export function resetMembers() {
  hydrating = null;
  state = { ...INITIAL };
  emit();
}

export function hydrateMembers(workspaceId, { force = false } = {}) {
  if (!workspaceId || !getAccessToken()) {
    resetMembers();
    return Promise.resolve(state);
  }
  if (hydrating && state.workspaceId === workspaceId && !force) return hydrating;
  if (state.ready && state.workspaceId === workspaceId && !force) return Promise.resolve(state);

  setState({
    workspaceId,
    ready: false,
    syncState: 'syncing',
    error: null,
    ...(state.workspaceId === workspaceId ? null : { members: [] }),
  });

  hydrating = fetchWorkspaceMembers(workspaceId)
    .then((data) => {
      if (state.workspaceId !== workspaceId) return state;
      setState({
        members: Array.isArray(data?.members) ? data.members : [],
        ready: true,
        syncState: 'synced',
        error: null,
      });
      return state;
    })
    .catch((error) => {
      if (state.workspaceId !== workspaceId) return state;
      setState({
        ready: true,
        syncState: 'offline',
        error: error?.message || 'Unable to load workspace members.',
      });
      return state;
    })
    .finally(() => {
      hydrating = null;
    });

  return hydrating;
}
