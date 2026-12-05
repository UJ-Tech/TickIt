import { Platform } from 'react-native';

/**
 * Temp API client.
 *
 * Points at the local mock API in `mock-server/server.mjs`. Override with
 * `EXPO_PUBLIC_API_URL="http://192.168.x.x:4000"` when testing on a device.
 *
 * Every call is short-lived and fails soft: the app keeps working from local
 * state if the mock server is not running.
 */
const DEFAULT_BASE = Platform.select({
  android: 'http://10.0.2.2:4000',
  default: 'http://localhost:4000',
});

export const API_BASE_URL = (
  process.env.EXPO_PUBLIC_API_URL || DEFAULT_BASE
).replace(/\/+$/, '');

const TIMEOUT_MS = 2500;

async function request(path, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        ...(options.body ? { 'Content-Type': 'application/json' } : null),
        ...options.headers,
      },
    });

    if (!response.ok) {
      throw new Error(`Request failed with ${response.status}`);
    }

    if (response.status === 204) return null;
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

/** Returns `{ updates: { [taskId]: { status, updatedAt } } }`. */
export function fetchTaskUpdates() {
  return request('/api/tasks');
}

export function patchTaskStatus(id, status) {
  return request(`/api/tasks/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}
