import { Platform } from 'react-native';

import * as Linking from 'expo-linking';

/**
 * Where Supabase should send the user after Google sign-in.
 *
 * `Linking.createURL` resolves the app scheme (`com.tickit.app://`) on native, which
 * is correct for builds. On web it hard-codes the `https` scheme and has no
 * host, which produces an unusable `https:///auth/callback` redirect. The
 * browser already knows the real origin, so use that instead.
 */
export const OAUTH_CALLBACK_PATH = 'auth/callback';

export function getOAuthRedirectUri() {
  // Escape hatch: pin the exact value that is allowlisted in Supabase. The
  // auto-detected URI changes with the runtime (Expo Go gives `exp://`, a
  // development build gives `com.tickit.app://`).
  const override = process.env.EXPO_PUBLIC_OAUTH_REDIRECT;
  if (override) {
    return override;
  }

  if (Platform.OS === 'web') {
    const origin = globalThis.location?.origin;
    if (origin) {
      return `${origin}/${OAUTH_CALLBACK_PATH}`;
    }
  }

  return Linking.createURL(OAUTH_CALLBACK_PATH);
}
