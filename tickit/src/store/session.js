import { useSyncExternalStore } from 'react';

import {
  fetchCurrentUser,
  refreshSession,
  signIn as signInRequest,
  signOut as signOutRequest,
  signUp as signUpRequest,
  updateProfile,
} from '../api/client';
import {
  clearStoredSession,
  readStoredSession,
  setAccessToken,
  writeStoredSession,
} from '../api/session';
import { resetFocus } from './focus';
import { resetPreferences } from './preferences';
import { resetSync } from './sync';
import { resetTasks } from './tasks';
import { resetWorkspace } from './workspace';

/**
 * Auth session store.
 *
 * Backed by the Tickit Express API (Supabase Auth underneath). The token is
 * persisted with `src/api/session.js`; a local demo session can still be used
 * to explore the seeded UI without a backend account.
 */
const SIGNED_OUT = {
  status: 'signed_out', // loading | signed_out | authenticating | authenticated | pending_verification
  user: null,
  demo: false,
  error: null,
};

let state = { ...SIGNED_OUT, status: 'loading' };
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

export function getSessionSnapshot() {
  return state;
}

export function useSession() {
  return useSyncExternalStore(
    subscribe,
    getSessionSnapshot,
    getSessionSnapshot,
  );
}

/** Drop every account-scoped store so the next sign-in starts clean. */
function resetLocalState() {
  resetWorkspace();
  resetTasks();
  resetPreferences();
  resetSync();
  resetFocus();
}

function sessionFromResponse(data) {
  const session = data?.session;
  if (!session?.accessToken) return null;

  return {
    accessToken: session.accessToken,
    refreshToken: session.refreshToken,
    expiresAt: session.expiresAt,
    user: data.user ?? null,
  };
}

/** Restore a persisted session on app start. */
export async function restoreSession() {
  const stored = await readStoredSession();

  if (!stored?.accessToken) {
    setState({ ...SIGNED_OUT });
    return getSessionSnapshot();
  }

  if (stored.expiresAt && stored.expiresAt * 1000 < Date.now() + 30000) {
    if (stored.refreshToken) {
      try {
        const data = await refreshSession(stored.refreshToken);
        const refreshed = sessionFromResponse(data);

        if (refreshed) {
          await writeStoredSession(refreshed);
          setState({
            status: 'authenticated',
            user: refreshed.user ?? stored.user ?? null,
            demo: false,
            error: null,
          });
          return getSessionSnapshot();
        }
      } catch {
        // Fall through to a clean signed-out state.
      }
    }

    await clearStoredSession();
    setState({ ...SIGNED_OUT });
    return getSessionSnapshot();
  }

  setAccessToken(stored.accessToken);
  setState({
    status: 'authenticated',
    user: stored.user ?? null,
    demo: false,
    error: null,
  });

  // Confirm the token server-side without blocking the UI on failure.
  fetchCurrentUser()
    .then((data) => {
      if (data?.user) setState({ user: data.user });
    })
    .catch(() => {});

  return getSessionSnapshot();
}

export async function signIn({ email, password }) {
  setState({ status: 'authenticating', error: null });

  try {
    const data = await signInRequest({ email, password });
    const session = sessionFromResponse(data);

    if (!session) {
      throw new Error('The server did not return a session.');
    }

    await writeStoredSession(session);
    setState({
      status: 'authenticated',
      user: session.user,
      demo: false,
      error: null,
    });

    return { ok: true };
  } catch (error) {
    const message = error?.message || 'Unable to sign in.';
    setState({ ...SIGNED_OUT, error: message });
    return { ok: false, message };
  }
}

export async function signUp({ email, password, fullName }) {
  setState({ status: 'authenticating', error: null });

  try {
    const data = await signUpRequest({ email, password });
    const session = sessionFromResponse(data);

    if (!session) {
      setState({
        status: 'pending_verification',
        user: data?.user ?? null,
        demo: false,
        error: null,
      });
      return { ok: true, requiresEmailVerification: true };
    }

    await writeStoredSession(session);

    // The auth user only carries email; the display name lives on the profile.
    if (fullName?.trim()) {
      try {
        await updateProfile({ name: fullName.trim() });
      } catch {
        // A missing display name should not block a successful sign-up.
      }
    }

    setState({
      status: 'authenticated',
      user: session.user,
      demo: false,
      error: null,
    });

    return { ok: true, requiresEmailVerification: false };
  } catch (error) {
    const message = error?.message || 'Unable to create the account.';
    setState({ ...SIGNED_OUT, error: message });
    return { ok: false, message };
  }
}

/** Explore the seeded app data without a backend account. */
export async function startDemoSession() {
  await clearStoredSession();
  resetLocalState();
  setState({
    status: 'authenticated',
    user: { id: 'demo', email: 'demo@tickit.app' },
    demo: true,
    error: null,
  });
}

export async function signOut() {
  if (state.status === 'authenticated' && !state.demo) {
    try {
      await signOutRequest();
    } catch {
      // Signing out locally is still correct if the network is unavailable.
    }
  }

  await clearStoredSession();
  resetLocalState();
  setState({ ...SIGNED_OUT });
}
