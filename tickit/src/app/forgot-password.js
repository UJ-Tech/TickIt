import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';

import { requestPasswordReset } from '../api/client';
import { Button, TextField } from '../components/ui';
import { colors, radius, spacing, typography } from '../theme';
import { getPasswordResetRedirectUri } from '../utils/passwordReset';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function ForgotPasswordScreen() {
  const router = useRouter();

  const [email, setEmail] = useState('');
  const [errors, setErrors] = useState({});
  const [notice, setNotice] = useState('');
  const [sentTo, setSentTo] = useState('');
  const [busy, setBusy] = useState(false);

  function handleBack() {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/sign-in');
    }
  }

  async function sendResetLink(targetEmail) {
    setBusy(true);
    setErrors({});
    setNotice('');
    const redirectTo = getPasswordResetRedirectUri();

    try {
      await requestPasswordReset({ email: targetEmail, redirectTo });
      setSentTo(targetEmail);
    } catch (error) {
      // The backend rejects redirect URLs it does not allowlist. Fall back to
      // its configured default so the email still goes out, and say exactly
      // which URL has to be added.
      if (error?.code === 'invalid_redirect_url') {
        try {
          await requestPasswordReset({ email: targetEmail });
          setSentTo(targetEmail);
          setNotice(
            `Link sent, but ${redirectTo} is not allowlisted, so it will open ` +
              'the website instead of this app. Add that URL to ' +
              'PASSWORD_RESET_REDIRECT_URLS in backend/.env and to Supabase → ' +
              'Authentication → URL Configuration → Redirect URLs.',
          );
        } catch (fallbackError) {
          setErrors({
            form: fallbackError?.message || 'Unable to send the reset link.',
          });
        }
        return;
      }

      setErrors({ form: error?.message || 'Unable to send the reset link.' });
    } finally {
      setBusy(false);
    }
  }

  function handleSubmit() {
    const trimmed = email.trim();
    if (!EMAIL_REGEX.test(trimmed)) {
      setErrors({ email: 'Enter the email address you use for Tickit.' });
      return;
    }

    sendResetLink(trimmed);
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
              onPress={handleBack}
              hitSlop={10}
              accessibilityLabel="Back to Sign In"
              style={styles.backButton}
            >
              <Ionicons name="arrow-back" size={22} color={colors.text} />
            </Pressable>

            <Text style={styles.headerTitle}>Reset Password</Text>

            <View style={styles.headerSpacer} />
          </View>

          <View style={styles.hero}>
            <Text style={styles.headline}>
              Forgot your <Text style={styles.headlineAccent}>password?</Text>
            </Text>
            <Text style={styles.subtitle}>
              Enter the email for your Tickit account and we&apos;ll send you a
              link to set a new password.
            </Text>
          </View>

          {sentTo ? (
            <View style={styles.sentCard}>
              <View style={styles.sentIcon}>
                <Ionicons
                  name="mail-unread-outline"
                  size={22}
                  color={colors.success}
                />
              </View>
              <View style={styles.sentCopy}>
                <Text style={styles.sentTitle}>Check your inbox</Text>
                <Text style={styles.sentBody}>
                  We sent a reset link to{' '}
                  <Text style={styles.sentEmail}>{sentTo}</Text>. It can be used
                  once and expires after an hour.
                </Text>
                <Text style={styles.sentHint}>
                  Nothing yet? Check spam, then send it again.
                </Text>
              </View>
            </View>
          ) : (
            <View style={styles.form}>
              <TextField
                label="Work or Personal Email"
                icon="mail-outline"
                placeholder="courtney@studio.com"
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="email"
                value={email}
                error={errors.email}
                onChangeText={(text) => {
                  setEmail(text);
                  if (errors.email) {
                    setErrors((prev) => ({ ...prev, email: null }));
                  }
                }}
              />
            </View>
          )}

          {notice ? <Text style={styles.formNotice}>{notice}</Text> : null}

          {errors.form ? (
            <Text style={styles.formError}>{errors.form}</Text>
          ) : null}

          {sentTo ? (
            <View style={styles.actions}>
              <Button
                label={busy ? 'Sending…' : 'Send it again'}
                variant="secondary"
                disabled={busy}
                onPress={() => sendResetLink(sentTo)}
              />
              <Pressable
                onPress={() => {
                  setSentTo('');
                  setNotice('');
                }}
                hitSlop={8}
                accessibilityRole="button"
                style={styles.secondaryAction}
              >
                <Text style={styles.secondaryActionText}>Use a different email</Text>
              </Pressable>
            </View>
          ) : (
            <Button
              label={busy ? 'Sending…' : 'Send Reset Link'}
              variant="primary"
              disabled={busy}
              rightIcon={
                <Ionicons name="arrow-forward" size={18} color={colors.dark} />
              }
              onPress={handleSubmit}
              style={styles.submitButton}
            />
          )}

          <View style={styles.footer}>
            <Pressable
              onPress={() => router.replace('/sign-in')}
              hitSlop={8}
              accessibilityRole="button"
            >
              <Text style={styles.footerLink}>Back to sign in</Text>
            </Pressable>
          </View>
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
  form: {
    gap: spacing.md,
    marginBottom: spacing.lg,
  },
  submitButton: {
    marginTop: spacing.xs,
  },
  sentCard: {
    flexDirection: 'row',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.lg,
  },
  sentIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.full,
    backgroundColor: colors.successLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sentCopy: {
    flex: 1,
    gap: spacing.xs,
  },
  sentTitle: {
    ...typography.labelLg,
    color: colors.text,
  },
  sentBody: {
    ...typography.bodySm,
    color: colors.textMuted,
  },
  sentEmail: {
    ...typography.bodySm,
    fontFamily: typography.labelLg.fontFamily,
    color: colors.text,
  },
  sentHint: {
    ...typography.bodySm,
    color: colors.textLight,
  },
  actions: {
    gap: spacing.md,
  },
  secondaryAction: {
    alignItems: 'center',
    paddingVertical: spacing.xs,
  },
  secondaryActionText: {
    ...typography.labelMd,
    color: colors.primaryDark,
  },
  formError: {
    ...typography.bodySm,
    color: colors.error,
    marginBottom: spacing.sm,
  },
  formNotice: {
    ...typography.bodySm,
    color: colors.primaryDark,
    marginBottom: spacing.sm,
  },
  footer: {
    alignItems: 'center',
    marginTop: spacing.lg,
  },
  footerLink: {
    ...typography.labelLg,
    color: colors.primaryDark,
  },
});
