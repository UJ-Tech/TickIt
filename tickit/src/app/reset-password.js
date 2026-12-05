import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import * as Linking from 'expo-linking';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';

import { resetPassword } from '../api/client';
import { Button, TextField } from '../components/ui';
import { colors, radius, spacing, typography } from '../theme';
import {
  getPasswordResetRedirectUri,
  parseRecoveryLink,
  takePendingRecoveryLink,
} from '../utils/passwordReset';

const MIN_PASSWORD_LENGTH = 8;
const LINK_TIMEOUT_MS = 1500;

/**
 * Landing screen for the password-recovery email.
 *
 * Supabase puts the recovery session in the link, so this screen collects the
 * token, lets the user choose a new password, updates it through the API and
 * then sends them back to sign in.
 */
export default function ResetPasswordScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  // On native the link arrives as a deep link while the app is already open.
  const linkedUrl = Linking.useURL();

  const [status, setStatus] = useState('checking'); // checking | ready | invalid
  const [token, setToken] = useState('');
  const [linkError, setLinkError] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  // Only the first resolution counts; later URL events must not replace a token
  // the user is already typing against.
  const resolved = useRef(false);

  useEffect(() => {
    if (resolved.current) return undefined;

    let active = true;

    async function resolveLink() {
      const pending = takePendingRecoveryLink();
      const url =
        pending ||
        (Platform.OS === 'web'
          ? globalThis.location?.href || ''
          : linkedUrl || (await Linking.getInitialURL()) || '');

      const parsed = parseRecoveryLink(url, params);

      if (parsed.accessToken) {
        resolved.current = true;
        // The token lives in the URL; drop it so a refresh cannot replay it.
        if (Platform.OS === 'web') {
          globalThis.history?.replaceState?.(null, '', '/reset-password');
        }
        if (active) {
          setToken(parsed.accessToken);
          setStatus('ready');
        }
        return;
      }

      if (parsed.errorDesc) {
        resolved.current = true;
        if (active) {
          setLinkError(parsed.errorDesc);
          setStatus('invalid');
        }
      }
    }

    resolveLink();

    return () => {
      active = false;
    };
  }, [linkedUrl, params]);

  // Landing here without a link (typed URL, expired email, wrong redirect)
  // should explain itself instead of spinning forever.
  useEffect(() => {
    if (status !== 'checking') return undefined;

    const timer = setTimeout(() => {
      if (resolved.current) return;
      resolved.current = true;
      setStatus('invalid');
      setLinkError(
        `No reset link was found. Open the link from the email on this device ` +
          `(it should return to ${getPasswordResetRedirectUri()}).`,
      );
    }, LINK_TIMEOUT_MS);

    return () => clearTimeout(timer);
  }, [status]);

  async function handleSubmit() {
    const nextErrors = {};

    if (password.length < MIN_PASSWORD_LENGTH) {
      nextErrors.password = `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
    }
    if (confirmPassword !== password) {
      nextErrors.confirmPassword = 'Passwords do not match.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    setBusy(true);

    try {
      const data = await resetPassword(token, { password });
      const email = data?.user?.email || '';

      router.replace({
        pathname: '/sign-in',
        params: {
          notice: 'Password updated. Sign in with your new password.',
          ...(email ? { email } : null),
        },
      });
    } catch (error) {
      setBusy(false);
      const message =
        error?.status === 401
          ? 'This reset link has expired. Request a new one to continue.'
          : error?.message || 'Unable to update your password.';
      setErrors({ form: message });
    }
  }

  function renderBody() {
    if (status === 'checking') {
      return (
        <View style={styles.centered}>
          <ActivityIndicator size="small" color={colors.primary} />
          <Text style={styles.centeredText}>Checking your reset link…</Text>
        </View>
      );
    }

    if (status === 'invalid') {
      return (
        <View style={styles.invalidCard}>
          <View style={styles.invalidIcon}>
            <Ionicons name="alert-circle-outline" size={22} color={colors.error} />
          </View>
          <Text style={styles.invalidTitle}>This link is not usable</Text>
          <Text style={styles.invalidBody}>{linkError}</Text>
        </View>
      );
    }

    return (
      <View style={styles.form}>
        <TextField
          label="New Password"
          icon="lock-closed-outline"
          placeholder={`At least ${MIN_PASSWORD_LENGTH} characters`}
          secureTextEntry
          autoComplete="new-password"
          value={password}
          error={errors.password}
          onChangeText={(text) => {
            setPassword(text);
            if (errors.password) {
              setErrors((prev) => ({ ...prev, password: null }));
            }
          }}
        />

        <TextField
          label="Confirm New Password"
          icon="lock-closed-outline"
          placeholder="Re-enter your new password"
          secureTextEntry
          autoComplete="new-password"
          value={confirmPassword}
          error={errors.confirmPassword}
          onChangeText={(text) => {
            setConfirmPassword(text);
            if (errors.confirmPassword) {
              setErrors((prev) => ({ ...prev, confirmPassword: null }));
            }
          }}
        />

        {errors.form ? <Text style={styles.formError}>{errors.form}</Text> : null}

        <Button
          label={busy ? 'Updating…' : 'Update Password'}
          variant="primary"
          disabled={busy}
          rightIcon={
            <Ionicons name="checkmark" size={18} color={colors.dark} />
          }
          onPress={handleSubmit}
          style={styles.submitButton}
        />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.header}>
            <Pressable
              onPress={() => router.replace('/sign-in')}
              hitSlop={10}
              accessibilityLabel="Back to Sign In"
              style={styles.backButton}
            >
              <Ionicons name="arrow-back" size={22} color={colors.text} />
            </Pressable>

            <Text style={styles.headerTitle}>New Password</Text>

            <View style={styles.headerSpacer} />
          </View>

          <View style={styles.hero}>
            <Text style={styles.headline}>
              Set a new <Text style={styles.headlineAccent}>password</Text>
            </Text>
            <Text style={styles.subtitle}>
              Choose something you have not used before. You will sign in again
              with it right after.
            </Text>
          </View>

          {renderBody()}

          {status === 'invalid' ? (
            <Button
              label="Request a new link"
              variant="primary"
              onPress={() => router.replace('/forgot-password')}
            />
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  flex: {
    flex: 1,
  },
  container: {
    paddingHorizontal: spacing.screen,
    paddingTop: spacing.md,
    paddingBottom: spacing.xl,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.lg,
  },
  backButton: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    ...typography.headlineSm,
    color: colors.text,
  },
  headerSpacer: {
    width: 36,
  },
  hero: {
    marginBottom: spacing.lg,
    gap: spacing.sm,
  },
  headline: {
    ...typography.headlineLg,
    color: colors.text,
  },
  headlineAccent: {
    color: colors.primary,
  },
  subtitle: {
    ...typography.bodyMd,
    color: colors.textMuted,
  },
  centered: {
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.xl,
  },
  centeredText: {
    ...typography.bodyMd,
    color: colors.textMuted,
    textAlign: 'center',
  },
  form: {
    gap: spacing.md,
  },
  submitButton: {
    marginTop: spacing.xs,
  },
  formError: {
    ...typography.bodySm,
    color: colors.error,
  },
  invalidCard: {
    gap: spacing.sm,
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.lg,
  },
  invalidIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.full,
    backgroundColor: colors.cardTinted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  invalidTitle: {
    ...typography.labelLg,
    color: colors.text,
  },
  invalidBody: {
    ...typography.bodySm,
    color: colors.textMuted,
  },
});
