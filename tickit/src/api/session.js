import { Platform } from 'react-native';

import * as SecureStore from 'expo-secure-store';

/**
 * Session persistence for the Tickit backend.
 *
 * Native builds use Expo SecureStore; web falls back to localStorage. The
 * access and refresh tokens are also cached in memory so the API client can
 * read them synchronously during a request or a 401 retry.
 */
const STORAGE_KEY = 'tickit.session';

let accessToken = null;
let refreshToken = null;

export function getAccessToken() {
  return accessToken;
}

export function getRefreshToken() {
  return refreshToken;
}

export function setAccessToken(token) {
  accessToken = token || null;
}

function rememberSession(session) {
  accessToken = session?.accessToken || null;
  refreshToken = session?.refreshToken || null;
}

function webStorage() {
  return Platform.OS === 'web' ? globalThis.localStorage : null;
}

export async function readStoredSession() {
  try {
    const raw =
      Platform.OS === 'web'
        ? webStorage()?.getItem(STORAGE_KEY) ?? null
        : await SecureStore.getItemAsync(STORAGE_KEY);

    if (!raw) return null;

    const stored = JSON.parse(raw);
    rememberSession(stored);
    return stored;
  } catch {
    return null;
  }
}

export async function writeStoredSession(session) {
  if (!session) {
    await clearStoredSession();
    return;
  }

  rememberSession(session);

  try {
    const raw = JSON.stringify(session);
    if (Platform.OS === 'web') {
      webStorage()?.setItem(STORAGE_KEY, raw);
    } else {
      await SecureStore.setItemAsync(STORAGE_KEY, raw);
    }
  } catch {
    // Storage is a convenience; the in-memory session still works.
  }
}

export async function clearStoredSession() {
  rememberSession(null);

  try {
    if (Platform.OS === 'web') {
      webStorage()?.removeItem(STORAGE_KEY);
    } else {
      await SecureStore.deleteItemAsync(STORAGE_KEY);
    }
  } catch {
    // Nothing to clear.
  }
}
