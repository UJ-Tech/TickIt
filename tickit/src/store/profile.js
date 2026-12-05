import { useSyncExternalStore } from 'react';

import { fetchProfile, updateProfile as updateProfileRequest } from '../api/client';
import { getAccessToken } from '../api/session';

/**
 * Account identity is kept separately from the auth session. Auth metadata is
 * a useful sign-in fallback, but this store is the one source used by every
 * signed-in screen once `/me/profile` has loaded.
 */
const INITIAL = {
  id: null,
  name: null,
  job_title: null,
  email: null,
  avatar_url: null,
  ready: false,
  syncState: 'idle', // idle | syncing | synced | offline
  error: null,
};

let state = { ...INITIAL };
let hydrating = null;
let profileEpoch = 0;
const listeners = new Set();

function emit() {
  for (const listener of listeners) listener();
}

function setState(patch) {
  state = { ...state, ...patch };
  emit();
}

function fromRemote(profile) {
  return {
    id: profile?.id ?? null,
    name: profile?.name ?? null,
    job_title: profile?.job_title ?? null,
    email: profile?.email ?? null,
    avatar_url: profile?.avatar_url ?? null,
  };
}

export function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getProfileSnapshot() {
  return state;
}

export function useProfile() {
  return useSyncExternalStore(subscribe, getProfileSnapshot, getProfileSnapshot);
}

export function resetProfile() {
  profileEpoch += 1;
  hydrating = null;
  state = { ...INITIAL };
  emit();
}

export function hydrateProfile({ force = false } = {}) {
  if (!getAccessToken()) {
    resetProfile();
    return Promise.resolve(getProfileSnapshot());
  }
  if (hydrating && !force) return hydrating;
  if (state.ready && !force) return Promise.resolve(getProfileSnapshot());

  const epoch = profileEpoch;
  setState({ syncState: 'syncing', error: null });

  hydrating = fetchProfile()
    .then((data) => {
      if (epoch !== profileEpoch) return getProfileSnapshot();
      setState({
        ...fromRemote(data?.profile),
        ready: true,
        syncState: 'synced',
        error: null,
      });
      return getProfileSnapshot();
    })
    .catch((error) => {
      if (epoch !== profileEpoch) return getProfileSnapshot();
      setState({
        ready: true,
        syncState: 'offline',
        error: error?.message || 'Unable to load your profile.',
      });
      return getProfileSnapshot();
    })
    .finally(() => {
      if (epoch === profileEpoch) hydrating = null;
    });

  return hydrating;
}

/** Save profile identity optimistically, then keep the server response. */
export async function saveProfile(updates = {}) {
  const previous = state;
  const remote = Boolean(getAccessToken());
  const localUpdates = {
    ...(updates.name !== undefined ? { name: updates.name.trim() } : null),
    ...(updates.job_title !== undefined
      ? { job_title: updates.job_title.trim() || null }
      : null),
  };

  setState({ ...localUpdates, syncState: remote ? 'syncing' : 'idle', error: null });
  if (!remote) return { ok: true, profile: getProfileSnapshot() };

  try {
    const data = await updateProfileRequest(localUpdates);
    setState({
      ...fromRemote(data?.profile),
      ready: true,
      syncState: 'synced',
      error: null,
    });
    return { ok: true, profile: getProfileSnapshot() };
  } catch (error) {
    setState({
      ...previous,
      syncState: 'offline',
      error: error?.message || 'Unable to save your profile.',
    });
    return { ok: false, message: getProfileSnapshot().error };
  }
}
