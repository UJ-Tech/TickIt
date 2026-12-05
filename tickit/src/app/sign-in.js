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
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { fetchGoogleOAuthUrl } from '../api/client';
import { Button, TextField } from '../components/ui';
import { completeOAuthCallback, signIn } from '../store/session';
import { hydrateTasks } from '../store/tasks';
import { ensurePersonalWorkspace, hydrateWorkspaces } from '../store/workspace';
import { colors, radius, spacing, typography } from '../theme';
import { getOAuthRedirectUri } from '../utils/oauthRedirect';

export default function SignInScreen() {
  const router = useRouter();
  // `/reset-password` sends the account's email and a success notice back here.
  const params = useLocalSearchParams();

  const [email, setEmail] = useState(
    typeof params.email === 'string' ? params.email : '',
  );
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState({});
  const notice = typeof params.notice === 'string' ? params.notice : '';

  function handleBack() {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  }

  async function finishGoogleSignIn(callbackUrl) {
    const result = await completeOAuthCallback(callbackUrl);
    if (!result.ok) {
      setErrors({ form: result.message });
      return;
    }

    router.replace('/today');
  }

  async function handleGoogleSignIn() {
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
        await finishGoogleSignIn(session.url);
      } else if (session.type === 'dismiss') {
        setErrors({
          form:
            'Google sign-in closed before returning to the app. Make sure ' +
            `${redirectTo} is allowed in Supabase → Authentication → URL Configuration.`,
        });
      }
    } catch (error) {
      setErrors({ form: error?.message || 'Unable to start Google sign-in.' });
    }
  }

  async function handleSignIn() {
    const nextErrors = {};
    if (!email.trim()) {
      nextErrors.email = 'Please enter your email address.';
    }
    if (!password) {
      nextErrors.password = 'Please enter your password.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    const result = await signIn({ email: email.trim(), password });

    if (!result.ok) {
      setErrors({ form: result.message });
      return;
    }

    await hydrateWorkspaces({ force: true });
    await ensurePersonalWorkspace();
    await hydrateTasks({ force: true });

    // Personal first: a fresh account lands on Today with a personal space.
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
          accessibilityLabel="Back to Splash"
          style={styles.backButton}>
          <Ionicons name="arrow-back" size={22} color={colors.text} />
        </Pressable>

          <Text style={styles.headerTitle}>Sign In</Text>

          <View style={styles.headerSpacer} />
        </View>
          {/* Greeting */}
          <View style={styles.hero}>
            <Text style={styles.headline}>
              Welcome back to <Text style={styles.headlineAccent}>Tickit</Text>
             </Text>
             <Text style={styles.subtitle}>
              Pick up your tasks, focus blocks, and personal space right where you left off.
             </Text>
          </View>

          {/* Social Auth */}
          <View style={styles.socialGroup}>
            <Button
              label="Continue with Google"
              variant="secondary"
              onPress={handleGoogleSignIn}
              leftIcon={<Ionicons name="logo-google" size={18} color={colors.text} />}
            />
          </View>

          {/* Divider */}
          <View style={styles.dividerRow}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>or sign in with email</Text>
            <View style={styles.dividerLine} />
          </View>

          {/* Email & Password Form */}
          <View style={styles.form}>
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
              rightLabel="Forgot?"
              onRightPress={() => router.push('/forgot-password')}
              icon="lock-closed-outline"
              placeholder="••••••••••••"
              secureTextEntry
              value={password}
              error={errors.password}
              onChangeText={(text) => {
                setPassword(text);
                if (errors.password) setErrors((prev) => ({ ...prev, password: null }));
              }}
            />

            {notice ? (
              <Text style={styles.formNotice}>{notice}</Text>
            ) : null}

            {errors.form ? (
              <Text style={styles.formError}>{errors.form}</Text>
            ) : null}

            <Button
              label="Sign In"
              variant="primary"
              rightIcon={<Ionicons name="arrow-forward" size={18} color={colors.dark} />}
              onPress={handleSignIn}
              style={styles.submitButton}
            />
          </View>

          {/* Footer */}
          <View style={styles.footer}>
            <View style={styles.signupRow}>
              <Text style={styles.signupPrompt}>New to Tickit? </Text>
              <Pressable onPress={() => router.push('/sign-up')} hitSlop={8}>
                <Text style={styles.signupLink}>Create an account</Text>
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
    color: colors.success,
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
  demoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.cardTinted,
    borderWidth: 1,
    borderColor: colors.border,
  },
  demoPressed: {
    opacity: 0.75,
  },
  demoDot: {
    width: 8,
    height: 8,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
  },
  demoCopy: {
    flex: 1,
    minWidth: 0,
  },
  demoLabel: {
    ...typography.labelMd,
    color: colors.text,
  },
  demoValue: {
    ...typography.bodySm,
    color: colors.textMuted,
    marginTop: 1,
  },
  demoAction: {
    ...typography.labelMd,
    color: colors.primaryDark,
  },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.xs,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  checkboxLabel: {
    ...typography.bodySm,
    color: colors.textMuted,
  },
  submitButton: {
    marginTop: spacing.xs,
  },
  proofCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.cardTinted,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.lg,
  },
  avatarRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: radius.full,
    borderWidth: 2,
    borderColor: colors.card,
  },
  avatarOverlap: {
    marginLeft: -10,
  },
  avatarCount: {
    width: 34,
    height: 34,
    borderRadius: radius.full,
    backgroundColor: colors.sand,
    borderWidth: 2,
    borderColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarCountText: {
    ...typography.labelSm,
    color: colors.text,
  },
  proofText: {
    flex: 1,
    gap: 2,
  },
  proofTitle: {
    ...typography.labelMd,
    color: colors.text,
  },
  proofSubtitle: {
    ...typography.bodySm,
    color: colors.textMuted,
  },
  footer: {
    alignItems: 'center',
    gap: spacing.sm,
  },
  signupRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    justifyContent: 'center',
  },
  signupPrompt: {
    ...typography.bodyMd,
    color: colors.textMuted,
  },
  signupLink: {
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