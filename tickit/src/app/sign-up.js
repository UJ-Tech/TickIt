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
import * as WebBrowser from 'expo-web-browser';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { fetchGoogleOAuthUrl } from '../api/client';
import { Button, TextField } from '../components/ui';
import { completeOAuthCallback, signUp } from '../store/session';
import { hydrateTasks } from '../store/tasks';
import { ensurePersonalWorkspace, hydrateWorkspaces } from '../store/workspace';
import { colors, spacing, typography } from '../theme';
import { getOAuthRedirectUri } from '../utils/oauthRedirect';

export default function SignUpScreen() {
  const router = useRouter();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [notice, setNotice] = useState('');

  function handleBack() {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/sign-in');
    }
  }

  async function finishGoogleSignUp(callbackUrl) {
    const result = await completeOAuthCallback(callbackUrl);
    if (!result.ok) {
      setErrors({ form: result.message });
      return;
    }

    router.replace('/today');
  }

  async function handleGoogleSignUp() {
    setErrors({});
    try {
      const redirectTo = getOAuthRedirectUri();
      const { url } = await fetchGoogleOAuthUrl(redirectTo);

      if (Platform.OS === 'web' && globalThis.location?.assign) {
        globalThis.location.assign(url);
        return;
      }

      // Expo Go and native builds: keep the browser in an auth session so the
      // redirect comes back to us as data instead of relying on a deep link.
      const session = await WebBrowser.openAuthSessionAsync(url, redirectTo);
      if (session.type === 'success' && session.url) {
        await finishGoogleSignUp(session.url);
      } else if (session.type === 'dismiss') {
        setErrors({
          form:
            'Google sign-up closed before returning to the app. Make sure ' +
            `${redirectTo} is allowed in Supabase → Authentication → URL Configuration.`,
        });
      }
    } catch (error) {
      setErrors({ form: error?.message || 'Unable to start Google sign-up.' });
    }
  }

  async function handleSignUp() {
    const nextErrors = {};
    setNotice('');

    if (!fullName.trim()) {
      nextErrors.fullName = 'Please enter your name.';
    }
    if (!email.trim()) {
      nextErrors.email = 'Please enter your email address.';
    }
    if (password.length < 8) {
      nextErrors.password = 'Password must be at least 8 characters.';
    }
    if (confirmPassword !== password) {
      nextErrors.confirmPassword = 'Passwords do not match.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    const result = await signUp({
      email: email.trim(),
      password,
      fullName: fullName.trim(),
    });

    if (!result.ok) {
      setErrors({ form: result.message });
      return;
    }

    if (result.requiresEmailVerification) {
      setNotice(
        'Account created. Check your email to confirm it, then sign in.',
      );
      return;
    }

    await hydrateWorkspaces({ force: true });
    await ensurePersonalWorkspace();
    await hydrateTasks({ force: true });
    router.replace('/today');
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
          {/* Header */}
          <View style={styles.header}>
            <Pressable
              onPress={handleBack}
              hitSlop={10}
              accessibilityLabel="Back to Sign In"
              style={styles.backButton}
            >
              <Ionicons name="arrow-back" size={22} color={colors.text} />
            </Pressable>

            <Text style={styles.headerTitle}>Create Account</Text>

            <View style={styles.headerSpacer} />
          </View>

          {/* Greeting */}
          <View style={styles.hero}>
            <Text style={styles.headline}>
              Start calm work with <Text style={styles.headlineAccent}>Tickit</Text>
            </Text>
            <Text style={styles.subtitle}>
              Start with a personal space — no team or setup step required.
            </Text>
          </View>

          {/* Social Auth */}
          <View style={styles.socialGroup}>
            <Button
              label="Sign Up with Google"
              variant="secondary"
              onPress={handleGoogleSignUp}
              leftIcon={<Ionicons name="logo-google" size={18} color={colors.text} />}
            />
          </View>

          {/* Divider */}
          <View style={styles.dividerRow}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>or sign up with email</Text>
            <View style={styles.dividerLine} />
          </View>

          {/* Sign Up Form */}
          <View style={styles.form}>
            <TextField
              label="Full Name"
              icon="person-outline"
              placeholder="Courtney Chen"
              autoCapitalize="words"
              value={fullName}
              error={errors.fullName}
              onChangeText={(text) => {
                setFullName(text);
                if (errors.fullName) setErrors((prev) => ({ ...prev, fullName: null }));
              }}
            />

            <TextField
              label="Work or Personal Email"
              icon="mail-outline"
              placeholder="courtney@studio.com"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              value={email}
              error={errors.email}
              onChangeText={(text) => {
                setEmail(text);
                if (errors.email) setErrors((prev) => ({ ...prev, email: null }));
              }}
            />

            <TextField
              label="Password"
              icon="lock-closed-outline"
              placeholder="At least 8 characters"
              secureTextEntry
              value={password}
              error={errors.password}
              onChangeText={(text) => {
                setPassword(text);
                if (errors.password) setErrors((prev) => ({ ...prev, password: null }));
              }}
            />

            <TextField
              label="Confirm Password"
              icon="lock-closed-outline"
              placeholder="Re-enter your password"
              secureTextEntry
              value={confirmPassword}
              error={errors.confirmPassword}
              onChangeText={(text) => {
                setConfirmPassword(text);
                if (errors.confirmPassword) {
                  setErrors((prev) => ({ ...prev, confirmPassword: null }));
                }
              }}
            />

            {notice ? (
              <Text style={styles.formNotice}>{notice}</Text>
            ) : null}

            {errors.form ? (
              <Text style={styles.formError}>{errors.form}</Text>
            ) : null}

            <Button
              label="Create Account"
              variant="primary"
              rightIcon={<Ionicons name="arrow-forward" size={18} color={colors.dark} />}
              onPress={handleSignUp}
              style={styles.submitButton}
            />
          </View>

          {/* Footer */}
          <View style={styles.footer}>
            <View style={styles.signinRow}>
              <Text style={styles.signinPrompt}>Already have an account? </Text>
              <Pressable onPress={() => router.push('/sign-in')} hitSlop={8}>
                <Text style={styles.signinLink}>Sign In</Text>
              </Pressable>
            </View>

            <View style={styles.legalRow}>
              <Pressable onPress={() => console.log('Privacy Policy — placeholder')} hitSlop={8}>
                <Text style={styles.legalLink}>Privacy Policy</Text>
              </Pressable>
              <Text style={styles.legalDot}>•</Text>
              <Pressable onPress={() => console.log('Terms of Service — placeholder')} hitSlop={8}>
                <Text style={styles.legalLink}>Terms of Service</Text>
              </Pressable>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  socialNote: {
    ...typography.bodySm,
    color: colors.textMuted,
    textAlign: 'center',
    marginTop: -spacing.md,
    marginBottom: spacing.lg,
  },
  formError: {
    ...typography.bodySm,
    color: '#ba1a1a',
    marginBottom: spacing.sm,
  },
  formNotice: {
    ...typography.bodySm,
    color: colors.tertiary,
    marginBottom: spacing.sm,
  },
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
  socialGroup: {
    gap: spacing.sm + 4,
    marginBottom: spacing.lg,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: colors.border,
  },
  dividerText: {
    ...typography.bodySm,
    color: colors.textMuted,
  },
  form: {
    gap: spacing.md,
    marginBottom: spacing.lg,
  },
  submitButton: {
    marginTop: spacing.xs,
  },
  footer: {
    alignItems: 'center',
    gap: spacing.sm,
  },
  signinRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    justifyContent: 'center',
  },
  signinPrompt: {
    ...typography.bodyMd,
    color: colors.textMuted,
  },
  signinLink: {
    ...typography.labelLg,
    color: colors.primaryDark,
  },
  legalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  legalLink: {
    ...typography.bodySm,
    color: colors.textMuted,
  },
  legalDot: {
    color: colors.textMuted,
  },
});