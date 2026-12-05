import { useSyncExternalStore } from 'react';

/**
 * Tiny session store for the active workspace.
 *
 * Setup choices are kept in memory for the session so the header on Today and
 * Timeline can show the name the user picked. Real persistence can replace the
 * internals later without touching the screens.
 */

const DEFAULT_WORKSPACE = {
  name: 'Design Core',
  mode: 'team', // solo | team
  accent: 'amber',
  cadence: '45', // 25 | 45 | 50
  beacon: true,
  invites: [],
  configured: false,
};

let state = { ...DEFAULT_WORKSPACE };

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

/**
 * Commit the setup screen choices for this session.
 * An empty name falls back to a friendly default so the app never shows a
 * blank workspace chip.
 */
export function completeWorkspaceSetup(choices = {}) {
  const name = (choices.name ?? state.name ?? '').trim() || 'My Workspace';

  setState({
    ...choices,
    name,
    invites: choices.invites ? [...choices.invites] : state.invites,
    configured: choices.configured ?? true,
  });

  return getWorkspaceSnapshot();
}

/** Test/demo helper: restore the seeded workspace. */
export function resetWorkspace() {
  state = { ...DEFAULT_WORKSPACE };
  emit();
}
