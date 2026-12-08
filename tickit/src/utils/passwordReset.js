import { Platform } from 'react-native';

import * as Linking from 'expo-linking';

import { parseOAuthTokens } from './oauthCallback';

/**
 * Password recovery links.
 *
 * Supabase sends the recovery token to the `redirectTo` URL we hand it, either
 * in the fragment (`#access_token=…&type=recovery`) or in the query string.
 * These helpers build the URL we ask for, recognise a recovery link, and pull
 * the token out of it.
 */
export const PASSWORD_RESET_PATH = 'reset-password';

/**
 * `myapp:///path` and `myapp://path` are the same deep link, but Supabase's
 * allowlist and the router compare them as plain strings. Normalise to the
 * single-slash form (what `Linking.createURL` produces on a build) so the URL
 * we request, the URL we recognise, and the URL in Supabase all read the same.
 */
export function normalizeDeepLink(url) {
  if (typeof url !== 'string' || !url) return url;
  return url.replace(/^([a-z][a-z0-9+.-]*):\/\/\/+/i, '$1://');
}

/**
 * Where Supabase should send the user after they tap the recovery email.
 *
 * The detected value changes with the runtime (Expo Go gives `exp://`, a
 * development build gives `com.tickit.app://`), so it can be pinned to the
 * exact URL allowlisted in Supabase with an env var.
 */
export function getPasswordResetRedirectUri() {
  const override = process.env.EXPO_PUBLIC_PASSWORD_RESET_REDIRECT;
  if (override) {
    return override;
  }

  if (Platform.OS === 'web') {
    const origin = globalThis.location?.origin;
    if (origin) {
      return `${origin}/${PASSWORD_RESET_PATH}`;
    }
  }

  return normalizeDeepLink(Linking.createURL(PASSWORD_RESET_PATH));
}

/**
 * A recovery link that lands on the site root (Supabase falls back to the Site
 * URL when our redirect is not allowlisted) is stashed here so the reset
 * screen can still pick up the token after navigation.
 */
let pendingRecoveryUrl = null;

export function setPendingRecoveryLink(url) {
  pendingRecoveryUrl = typeof url === 'string' && url ? url : null;
}

export function takePendingRecoveryLink() {
  const url = pendingRecoveryUrl;
  pendingRecoveryUrl = null;
  return url;
}

function readParam(url, searchParams, key) {
  const fromRouter = searchParams?.[key];
  if (fromRouter) return String(fromRouter);
  if (typeof url !== 'string' || !url) return null;

  const hashIndex = url.indexOf('#');
  const queryIndex = url.indexOf('?');
  const raw =
    hashIndex >= 0
      ? url.slice(hashIndex + 1)
      : queryIndex >= 0
        ? url.slice(queryIndex + 1)
        : '';

  if (!raw) return null;
  return new URLSearchParams(raw).get(key);
}

/** Read the recovery session (or the reason it failed) out of a link. */
export function parseRecoveryLink(url, searchParams) {
  const tokens = parseOAuthTokens(url, searchParams);
  const code = readParam(url, searchParams, 'code');
  const tokenHash = readParam(url, searchParams, 'token_hash');

  let errorDesc = tokens.errorDesc;

  // PKCE (`?code=`) and token-hash links need a verifier the app never had;
  // only the implicit recovery link can be completed here.
  if (!errorDesc && !tokens.accessToken && (code || tokenHash)) {
    errorDesc =
      'This reset link cannot be completed in the app. Request a new link and open the newest email.';
  }

  return {
    accessToken: tokens.accessToken || null,
    refreshToken: tokens.refreshToken || null,
    errorDesc: errorDesc || null,
  };
}

/** True when a URL carries a Supabase password-recovery result. */
export function isPasswordRecoveryUrl(url) {
  if (typeof url !== 'string' || !url) return false;

  const link = normalizeDeepLink(url);
  const hasRecoveryType = /[#?&]type=recovery(?:&|$)/.test(link);
  const hasToken = link.includes('access_token=');
  const expiredLink = /error_code=(?:otp_expired|flow_state_expired)/.test(link);

  return (hasToken && hasRecoveryType) || expiredLink;
}
