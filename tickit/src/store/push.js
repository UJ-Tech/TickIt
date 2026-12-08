import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { registerDevice } from '../api/client';
import { getPreferencesSnapshot } from './preferences';

// expo-notifications has no web implementation: even the module-scope handler
// registration throws `UnavailabilityError` in a browser.
if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: false,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

/**
 * Push device registration.
 *
 * Permission prompts and push tokens are unavailable in some targets (web,
 * Expo Go, a simulator), so every failure here is best-effort and never blocks
 * sign-in or boot.
 */
let pending = null;
let registeredForUserId = null;

async function resolvePushToken() {
  try {
    const permission = await Notifications.getPermissionsAsync();
    let status = permission?.status;

    if (status !== 'granted') {
      const requested = await Notifications.requestPermissionsAsync();
      status = requested?.status;
    }

    if (status !== 'granted') return null;

    try {
      const expoToken = await Notifications.getExpoPushTokenAsync();
      if (expoToken?.data) return expoToken.data;
    } catch {
      // Expo push tokens need an EAS project id on Android.
    }

    const deviceToken = await Notifications.getDevicePushTokenAsync();
    return typeof deviceToken?.data === 'string' ? deviceToken.data : null;
  } catch {
    return null;
  }
}

/**
 * Request permission and register this device when the signed-in user has
 * push enabled. Returns without registering for demo sessions.
 */
export function registerPushDevice(session) {
  if (pending) return pending;

  const userId = session?.user?.id;

  if (
    !session ||
    session.demo ||
    session.status !== 'authenticated' ||
    !userId
  ) {
    return Promise.resolve({ ok: false, reason: 'signed_out' });
  }

  if (getPreferencesSnapshot().push === false) {
    return Promise.resolve({ ok: false, reason: 'disabled' });
  }

  if (registeredForUserId === userId) {
    return Promise.resolve({ ok: true, reason: 'already_registered' });
  }

  const platform = Platform.OS;
  // Web has no push token; asking would only reject and log noise.
  if (!['ios', 'android'].includes(platform)) {
    return Promise.resolve({ ok: false, reason: 'unsupported_platform' });
  }

  pending = (async () => {
    try {
      const pushToken = await resolvePushToken();
      if (!pushToken) return { ok: false, reason: 'permission_or_token' };

      await registerDevice({
        push_token: pushToken,
        platform,
        device_name: `${Platform.OS} device`,
      });

      registeredForUserId = userId;
      return { ok: true };
    } catch {
      return { ok: false, reason: 'register_failed' };
    } finally {
      pending = null;
    }
  })();

  return pending;
}

/** Forget the registration when the account changes. */
export function resetPushRegistration() {
  registeredForUserId = null;
  pending = null;
}
