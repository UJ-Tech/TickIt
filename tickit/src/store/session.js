import { useSyncExternalStore } from 'react';

import {
  fetchCurrentUser,
  refreshSession,
  signIn as signInRequest,
  signOut as signOutRequest,
  signUp as signUpRequest,
} from '../api/client';
import {
  clearStoredSession,
  readStoredSession,
  setAccessToken,
  writeStoredSession,
} from '../api/session';
import { getOAuthRedirectUri } from '../utils/oauthRedirect';
import { parseOAuthTokens } from '../utils/oauthCallback';
import { resetApprovals } from './approvals';
import { resetBoards } from './boards';
import { resetFocus } from './focus';
import { resetNotes } from './notes';
import { hydratePreferences, resetPreferences } from './preferences';
import { hydrateProfile, resetProfile } from './profile';
import { registerPushDevice, resetPushRegistration } from './push';
import { resetSync } from './sync';
import { hydrateTasks, resetTasks } from './tasks';
import { hydrateWorkspaces, resetWorkspace } from './workspace';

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

/**
 * Bumped whenever an interactive sign-in or sign-out happens. Restoring a
 * stored session is asynchronous, so without this a slow (or expired) restore
 * can finish after a completed Google round trip and wipe the fresh session —
 * which looks like the app bouncing straight back to sign-in.
 */
let authEpoch = 0;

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
  resetNotes();
  resetBoards();
  resetApprovals();
  resetPreferences();
  resetProfile();
  resetSync();
  resetFocus();
  resetPushRegistration();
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
  const epoch = authEpoch;
  const stored = await readStoredSession();

  // A sign-in completed while storage was being read; its session wins.
  if (epoch !== authEpoch) return getSessionSnapshot();

  if (!stored?.accessToken) {
    setState({ ...SIGNED_OUT });
    return getSessionSnapshot();
  }

  if (stored.expiresAt && stored.expiresAt * 1000 < Date.now() + 30000) {
    if (stored.refreshToken) {
      try {
        const data = await refreshSession(stored.refreshToken);
        if (epoch !== authEpoch) return getSessionSnapshot();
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

    if (epoch !== authEpoch) return getSessionSnapshot();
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
      if (epoch !== authEpoch) return;
      if (data?.user) setState({ user: data.user });
    })
    .catch(() => {});

  return getSessionSnapshot();
}

export async function signIn({ email, password }) {
  authEpoch += 1;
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

    void hydrateProfile();
    hydratePreferences()
      .catch(() => {})
      .finally(() => registerPushDevice(getSessionSnapshot()));

    return { ok: true };
  } catch (error) {
    const message = error?.message || 'Unable to sign in.';
    setState({ ...SIGNED_OUT, error: message });
    return { ok: false, message };
  }
}

export async function completeOAuthSession({ accessToken, refreshToken, expiresIn }) {
  authEpoch += 1;
  setState({ status: 'authenticating', error: null });

  try {
    const expiresAt = expiresIn ? Math.floor(Date.now() / 1000) + Number(expiresIn) : null;
    setAccessToken(accessToken);
    const data = await fetchCurrentUser();
    const user = data?.user ?? null;

    await writeStoredSession({
      accessToken,
      refreshToken: refreshToken || null,
      expiresAt,
      user,
    });

    setState({
      status: 'authenticated',
      user,
      demo: false,
      error: null,
    });

    void hydrateProfile();
    hydratePreferences()
      .catch(() => {})
      .finally(() => registerPushDevice(getSessionSnapshot()));

    return { ok: true };
  } catch (error) {
    const message = error?.message || 'Unable to complete Google sign-in.';
    await clearStoredSession();
    setState({ ...SIGNED_OUT, error: message });
    return { ok: false, message };
  }
}

/**
 * Finish Google sign-in from a Supabase callback URL, then load the account's
 * personal space and tasks. Returns `{ ok, message }` rather than throwing so
 * every entry point (web redirect, deep link, in-app auth session) can show
 * the same error.
 */
export async function completeOAuthCallback(callbackUrl, searchParams) {
  const { accessToken, refreshToken, expiresIn, errorDesc } = parseOAuthTokens(
    callbackUrl,
    searchParams,
  );

  if (errorDesc) {
    setState({ ...SIGNED_OUT, error: errorDesc });
    return { ok: false, message: errorDesc };
  }

  if (!accessToken) {
    const message =
      `Google sign-in came back without a session. Add ${getOAuthRedirectUri()} ` +
      'to Supabase → Authentication → URL Configuration → Redirect URLs.';
    setState({ ...SIGNED_OUT, error: message });
    return { ok: false, message };
  }

  const result = await completeOAuthSession({ accessToken, refreshToken, expiresIn });
  if (!result.ok) return result;

  await hydrateWorkspaces({ force: true });
  await hydrateTasks({ force: true });

  return { ok: true };
}

export async function signUp({ email, password, fullName }) {
  authEpoch += 1;
  setState({ status: 'authenticating', error: null });

  try {
    const data = await signUpRequest({ email, password, name: fullName?.trim() });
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

    // The display name is sent to Supabase at creation, so the API response
    // already carries it (and the profile row is created from it).
    await writeStoredSession(session);

    setState({
      status: 'authenticated',
      user: session.user,
      demo: false,
      error: null,
    });

    void hydrateProfile();
    hydratePreferences()
      .catch(() => {})
      .finally(() => registerPushDevice(getSessionSnapshot()));

    return { ok: true, requiresEmailVerification: false };
  } catch (error) {
    const message = error?.message || 'Unable to create the account.';
    setState({ ...SIGNED_OUT, error: message });
    return { ok: false, message };
  }
}

/** Explore the seeded app data without a backend account. */
export async function startDemoSession() {
  authEpoch += 1;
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
  authEpoch += 1;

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
