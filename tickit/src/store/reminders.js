import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  AndroidImportance,
  cancelScheduledNotificationAsync,
  getPermissionsAsync,
  scheduleNotificationAsync,
  setNotificationChannelAsync,
} from 'expo-notifications';
import { Platform } from 'react-native';

import { getPreferencesSnapshot } from './preferences';

const REMINDERS_KEY = 'tickit.task-reminders.v1';
const CHANNEL_ID = 'task-reminders';

async function readScheduled() {
  try {
    return JSON.parse((await AsyncStorage.getItem(REMINDERS_KEY)) || '{}');
  } catch {
    return {};
  }
}

async function writeScheduled(value) {
  try {
    await AsyncStorage.setItem(REMINDERS_KEY, JSON.stringify(value));
  } catch {
    // The scheduled notification is still valid; only replacement may duplicate.
  }
}

async function ensureChannel() {
  if (Platform.OS !== 'android') return;
  await setNotificationChannelAsync(CHANNEL_ID, {
    name: 'Task reminders',
    importance: AndroidImportance.DEFAULT,
  });
}

/** Cancel an earlier device-local reminder for one task. */
export async function cancelTaskReminder(taskId) {
  if (!taskId) return;
  const scheduled = await readScheduled();
  const notificationId = scheduled[taskId];
  if (notificationId) {
    try {
      await cancelScheduledNotificationAsync(notificationId);
    } catch {
      // It may already have fired or been cleared by the OS.
    }
  }
  delete scheduled[taskId];
  await writeScheduled(scheduled);
}

/**
 * Schedule one device-local reminder. This deliberately stores only the
 * operating-system notification id on device; it must not be synced through
 * the shared task metadata because each teammate has their own device.
 */
export async function scheduleTaskReminder({ taskId, title, dueAt, minutesBefore = 0 }) {
  await cancelTaskReminder(taskId);

  const minutes = Number(minutesBefore) || 0;
  const dueDate = dueAt ? new Date(dueAt) : null;
  const triggerAt = dueDate ? dueDate.getTime() - minutes * 60 * 1000 : NaN;
  if (!taskId || minutes <= 0 || Number.isNaN(triggerAt) || triggerAt <= Date.now()) return null;
  if (getPreferencesSnapshot().push === false) return null;

  try {
    await ensureChannel();
    const permissions = await getPermissionsAsync();
    if (permissions?.status !== 'granted') return null;

    const notificationId = await scheduleNotificationAsync({
      content: {
        title: 'Task reminder',
        body: title || 'A task is coming up.',
        data: { url: `com.tickit.app://task-focus?id=${encodeURIComponent(taskId)}` },
        ...(Platform.OS === 'android' ? { channelId: CHANNEL_ID } : null),
      },
      trigger: new Date(triggerAt),
    });

    const scheduled = await readScheduled();
    scheduled[taskId] = notificationId;
    await writeScheduled(scheduled);
    return notificationId;
  } catch {
    return null;
  }
}
