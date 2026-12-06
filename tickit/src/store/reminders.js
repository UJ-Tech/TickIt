import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  AndroidImportance,
  cancelScheduledNotificationAsync,
  getPermissionsAsync,
  requestPermissionsAsync,
  scheduleNotificationAsync,
  setNotificationChannelAsync,
} from 'expo-notifications';
import { Platform } from 'react-native';

import { getPreferencesSnapshot } from './preferences';
import { ordinalToDateInfo } from '../data/tasks';

const REMINDERS_KEY = 'tickit.task-reminders.v1';
const CHANNEL_ID = 'task-reminders';

// Quiet hours mirror the Settings copy: 8 PM to 7 AM.
const QUIET_START_HOUR = 20;
const QUIET_END_HOUR = 7;

const isQuiet = (date) => {
  const hour = new Date(date).getHours();
  return hour >= QUIET_START_HOUR || hour < QUIET_END_HOUR;
};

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

/**
 * Reminders silently never appeared when permission had never been requested:
 * this asks once, and reports whether scheduling can proceed.
 */
async function ensurePermission() {
  const current = await getPermissionsAsync();

  if (current?.status === 'granted') return true;
  if (current?.status === 'denied' && current?.canAskAgain === false) {
    return false;
  }

  const requested = await requestPermissionsAsync();
  return requested?.status === 'granted';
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
  if (!taskId || Number.isNaN(triggerAt) || triggerAt <= Date.now()) return null;

  const preferences = getPreferencesSnapshot();
  if (preferences.push === false) return null;
  if (preferences.quiet && isQuiet(dueDate)) return null;

  try {
    await ensureChannel();
    if (!(await ensurePermission())) return null;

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

/** Reapply device reminders after notification or quiet-hour preferences change. */
export async function refreshTaskReminders(tasks) {
  const scheduled = await readScheduled();
  await Promise.all(
    Object.values(scheduled).map(async (notificationId) => {
      try {
        await cancelScheduledNotificationAsync(notificationId);
      } catch {
        // The operating system may already have removed this notification.
      }
    }),
  );
  await writeScheduled({});

  for (const task of tasks || []) {
    const minutesBefore = Number(task.metadata?.reminder_minutes) || 0;
    if (!minutesBefore || task.ordinal == null) continue;
    const date = ordinalToDateInfo(task.ordinal);
    const dueAt = new Date(
      date.year,
      date.month - 1,
      date.day,
      0,
      task.start || 0,
    ).toISOString();
    await scheduleTaskReminder({
      taskId: task.id,
      title: task.title,
      dueAt,
      minutesBefore,
    });
  }
}
