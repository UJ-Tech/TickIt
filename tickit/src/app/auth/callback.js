import * as Linking from 'expo-linking';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { completeOAuthCallback } from '../../store/session';
import { colors, spacing, type } from '../../theme/tokens';
import { isOAuthCallbackUrl } from '../../utils/oauthCallback';
import { getOAuthRedirectUri } from '../../utils/oauthRedirect';
import {
  isPasswordRecoveryUrl,
  setPendingRecoveryLink,
} from '../../utils/passwordReset';

export default function OAuthCallbackScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  // On native the redirect arrives as a deep link while the app is already
  // running, so subscribe to URL changes instead of only reading the launch URL.
  const linkedUrl = Linking.useURL();
  const [error, setError] = useState('');
  const started = useRef(false);

  // Landing here without a session (wrong redirect URL, expired link) used to
  // spin forever. Say what is wrong instead.
  useEffect(() => {
    const timer = setTimeout(() => {
      if (started.current) return;

      setError(
        `No sign-in session arrived. Make sure ${getOAuthRedirectUri()} is ` +
          'listed in Supabase → Authentication → URL Configuration → Redirect ' +
          'URLs, then try signing in again.',
      );
    }, 4000);

    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (started.current) return undefined;

    let active = true;

    async function finish() {
      const url =
        Platform.OS === 'web'
          ? globalThis.location?.href || ''
          : linkedUrl || (await Linking.getInitialURL()) || '';

      // Supabase falls back to its Site URL when the requested redirect is not
      // allowlisted, so a recovery email can land on this callback instead of
      // /reset-password. Hand it to the reset screen rather than treating the
      // recovery token as a normal sign-in.
      if (isPasswordRecoveryUrl(url)) {
        started.current = true;
        setPendingRecoveryLink(url);
        if (Platform.OS === 'web') {
          globalThis.history?.replaceState?.(null, '', '/reset-password');
        }
        if (active) router.replace('/reset-password');
        return;
      }

      // Expo Go can still be showing the pre-OAuth launch URL; wait for the
      // deep link that carries the session.
      if (!isOAuthCallbackUrl(url)) return;

      started.current = true;

      // Tokens live in the URL fragment. Drop it so a refresh cannot replay an
      // already-consumed session.
      if (Platform.OS === 'web') {
        globalThis.history?.replaceState?.(null, '', '/auth/callback');
      }

      const result = await completeOAuthCallback(url, params);

      if (!result.ok) {
        if (active) setError(result.message);
        return;
      }

      if (active) router.replace('/today');
    }

    finish();

    return () => {
      active = false;
    };
  }, [linkedUrl, params, router]);

  return (
    <View style={styles.root}>
      {error ? (
        <>
          <Text style={styles.error}>{error}</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back to sign in"
            onPress={() => router.replace('/sign-in')}
            style={({ pressed }) => [
              styles.action,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.actionText}>Back to sign in</Text>
          </Pressable>
        </>
      ) : (
        <>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.label}>Completing Google sign-in…</Text>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    backgroundColor: colors.surface,
    gap: spacing.md,
  },
  label: {
    ...type.bodyMd,
    color: colors.onSurface,
    // Centred text inside a centred parent was measured to its intrinsic width
    // on Android, which rounded down and shaved the last glyph ("sign-i" +
    // a clipped n). Stretching it gives the line the full box to draw in.
    alignSelf: 'stretch',
    textAlign: 'center',
    paddingHorizontal: spacing.xs,
  },
  error: {
    ...type.bodyMd,
    color: '#dc2626',
    alignSelf: 'stretch',
    textAlign: 'center',
  },
  action: {
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: 999,
    backgroundColor: colors.primaryContainer,
  },
  actionText: {
    ...type.labelLg,
    color: colors.onPrimaryContainer,
  },
  pressed: {
    opacity: 0.75,
  },
});
