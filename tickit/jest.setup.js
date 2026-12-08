/**
 * Shared Jest environment.
 *
 * `expo-notifications` installs a handler at import time, and its Jest build
 * mis-detects the returned subscription ("remove is not a function"), which took
 * down every suite that reaches the session store. Mock the module once here so
 * component tests exercise Tickit's code instead of the notifications runtime.
 */
const subscription = () => ({ remove: jest.fn() });

// @expo/vector-icons pulls expo-font -> expo-asset, which Metro resolves but
// the Node test resolver cannot. Icons render nothing in tests anyway.
jest.mock('@expo/vector-icons', () => ({
  Ionicons: () => null,
  MaterialIcons: () => null,
}));

jest.mock('expo-notifications', () => ({
  AndroidImportance: { MIN: 1, LOW: 2, DEFAULT: 3, HIGH: 4, MAX: 5 },
  setNotificationHandler: jest.fn(),
  getPermissionsAsync: jest.fn(async () => ({ status: 'denied' })),
  requestPermissionsAsync: jest.fn(async () => ({ status: 'denied' })),
  getExpoPushTokenAsync: jest.fn(async () => ({ data: 'test-token' })),
  getDevicePushTokenAsync: jest.fn(async () => ({ data: 'test-token' })),
  setNotificationChannelAsync: jest.fn(async () => null),
  scheduleNotificationAsync: jest.fn(async () => 'test-notification-id'),
  cancelScheduledNotificationAsync: jest.fn(async () => {}),
  getLastNotificationResponse: jest.fn(() => null),
  getLastNotificationResponseAsync: jest.fn(async () => null),
  clearLastNotificationResponse: jest.fn(),
  clearLastNotificationResponseAsync: jest.fn(async () => {}),
  addNotificationResponseReceivedListener: jest.fn(subscription),
  addPushTokenListener: jest.fn(subscription),
}));
