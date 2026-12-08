import { Platform } from 'react-native';

import * as Linking from 'expo-linking';
import Constants from 'expo-constants';

import { normalizeDeepLink } from './passwordReset';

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

  return normalizeDeepLink(Linking.createURL(OAUTH_CALLBACK_PATH));
}

export function getOAuthRedirectFailureMessage(redirectTo) {
  if (Constants.appOwnership === 'expo') {
    return (
      'Google sign-in cannot reliably return to the app in Expo Go because Expo Go ' +
      'does not use Tickit’s custom URL scheme. Run Tickit in a development build, ' +
      'then allowlist com.tickit.app://auth/callback in Supabase Authentication → URL Configuration.'
    );
  }

  return (
    'Google sign-in closed before Tickit received the callback. Add ' +
    `${redirectTo} to Supabase Authentication → URL Configuration → Redirect URLs. ` +
    'In Google Cloud, the authorized redirect URI must be your Supabase project’s ' +
    'https://<project-ref>.supabase.co/auth/v1/callback URL.'
  );
}
