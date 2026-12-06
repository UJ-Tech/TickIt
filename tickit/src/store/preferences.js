import { useSyncExternalStore } from 'react';

import { fetchPreferences, updatePreferences } from '../api/client';
import { getAccessToken } from '../api/session';

/**
 * Settings & privacy preferences, backed by `/api/me/preferences`.
 *
 * The screen reads the same shape it always did (`push`, `quiet`, `analytics`,
 * `offline`) and this store maps it onto the profile columns. Toggles are
 * optimistic: the switch moves immediately, the PATCH runs, and a failed write
 * rolls the toggle back and flags the sync pill.
 */

export const QUIET_HOURS = { start: '20:00', end: '07:00' };

const DEFAULTS = {
  push: true,
  quiet: true,
  analytics: false,
  offline: true,
  cadence: 50,
  dailyFocusMinutesGoal: 60,
  theme: 'system',
};

const DEFAULT_STATE = {
  ...DEFAULTS,
  ready: false,
  syncState: 'idle', // idle | syncing | synced | offline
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

export function getPreferencesSnapshot() {
  return state;
}

export function usePreferences() {
  return useSyncExternalStore(
    subscribe,
    getPreferencesSnapshot,
    getPreferencesSnapshot,
  );
}

/** Reset to defaults so another account never sees the previous toggles. */
export function resetPreferences() {
  setState({ ...DEFAULT_STATE });
}

/** Backend row → screen flags. */
function fromRemote(preferences) {
  return {
    push: preferences.push_enabled ?? DEFAULTS.push,
    quiet: Boolean(preferences.quiet_hours),
    analytics: preferences.analytics_consent ?? DEFAULTS.analytics,
    offline: preferences.offline_sync_enabled ?? DEFAULTS.offline,
    cadence: preferences.focus_cadence_minutes ?? DEFAULTS.cadence,
    dailyFocusMinutesGoal:
      preferences.daily_focus_minutes_goal ?? DEFAULTS.dailyFocusMinutesGoal,
    theme: preferences.theme || DEFAULTS.theme,
  };
}

/** Screen flags → backend columns, only for the keys that changed. */
function toRemote(patch) {
  const payload = {};

  if (patch.push !== undefined) payload.push_enabled = Boolean(patch.push);
  if (patch.quiet !== undefined) {
    payload.quiet_hours = patch.quiet ? { ...QUIET_HOURS } : null;
  }
  if (patch.analytics !== undefined) {
    payload.analytics_consent = Boolean(patch.analytics);
  }
  if (patch.offline !== undefined) {
    payload.offline_sync_enabled = Boolean(patch.offline);
  }
  if (patch.cadence !== undefined) {
    payload.focus_cadence_minutes = Number(patch.cadence);
  }
  if (patch.dailyFocusMinutesGoal !== undefined) {
    payload.daily_focus_minutes_goal = Number(patch.dailyFocusMinutesGoal);
  }
  if (patch.theme !== undefined) payload.theme = patch.theme;

  return payload;
}

let hydrating = null;

/** Load the signed-in user's preferences. */
export function hydratePreferences({ force = false } = {}) {
  if (!getAccessToken()) {
    setState({ ready: true, syncState: 'idle' });
    return Promise.resolve(getPreferencesSnapshot());
  }

  if (hydrating && !force) return hydrating;
  if (state.ready && !force) return Promise.resolve(getPreferencesSnapshot());

  setState({ syncState: 'syncing' });

  hydrating = (async () => {
    try {
      const data = await fetchPreferences();
      setState({
        ...fromRemote(data?.preferences ?? {}),
        ready: true,
        syncState: 'synced',
      });
    } catch {
      setState({ ready: true, syncState: 'offline' });
    } finally {
      hydrating = null;
    }

    return getPreferencesSnapshot();
  })();

  return hydrating;
}

/** Flip one preference and persist it. */
export async function setPreference(key, value) {
  const previous = state[key];

  setState({
    [key]: value,
    syncState: getAccessToken() ? 'syncing' : 'idle',
  });

  if (!getAccessToken()) return getPreferencesSnapshot();

  try {
    const data = await updatePreferences(toRemote({ [key]: value }));
    setState({
      ...(data?.preferences ? fromRemote(data.preferences) : null),
      syncState: 'synced',
    });
  } catch {
    setState({ [key]: previous, syncState: 'offline' });
  }

  return getPreferencesSnapshot();
}

/** Re-pull preferences after a failed write. */
export function retryPreferenceSync() {
  return hydratePreferences({ force: true });
}
