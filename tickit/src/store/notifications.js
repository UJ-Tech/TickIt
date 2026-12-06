import { useSyncExternalStore } from 'react';

import {
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../api/client';
import { getAccessToken } from '../api/session';

const INITIAL = {
  items: [],
  ready: false,
  loading: false,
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

export function useNotifications() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => state,
    () => state,
  );
}

export function notificationUnreadCount(items = state.items) {
  return items.filter((item) => !item.read_at).length;
}

export function resetNotifications() {
  hydrating = null;
  state = { ...INITIAL };
  emit();
}

export function hydrateNotifications({ force = false } = {}) {
  if (!getAccessToken()) {
    resetNotifications();
    return Promise.resolve(state);
  }
  if (hydrating && !force) return hydrating;
  if (state.ready && !force) return Promise.resolve(state);

  setState({ loading: true, error: null });
  hydrating = fetchNotifications()
    .then((data) => {
      setState({
        items: Array.isArray(data?.notifications) ? data.notifications : [],
        ready: true,
        loading: false,
        error: null,
      });
      return state;
    })
    .catch((error) => {
      setState({
        ready: true,
        loading: false,
        error: error?.message || 'Unable to load notifications.',
      });
      return state;
    })
    .finally(() => {
      hydrating = null;
    });

  return hydrating;
}

export async function readNotification(id) {
  const target = state.items.find((item) => item.id === id);
  if (!target || target.read_at) return state;

  const previous = state.items;
  setState({
    items: state.items.map((item) =>
      item.id === id ? { ...item, read_at: new Date().toISOString() } : item,
    ),
  });

  try {
    await markNotificationRead(id);
  } catch (error) {
    setState({
      items: previous,
      error: error?.message || 'Unable to mark the notification read.',
    });
  }
  return state;
}

export async function readAllNotifications() {
  const previous = state.items;
  if (notificationUnreadCount(previous) === 0) return state;

  setState({
    items: previous.map((item) => ({
      ...item,
      read_at: item.read_at || new Date().toISOString(),
    })),
    error: null,
  });
  try {
    await markAllNotificationsRead();
  } catch (error) {
    setState({
      items: previous,
      error: error?.message || 'Unable to mark notifications read.',
    });
  }
  return state;
}
