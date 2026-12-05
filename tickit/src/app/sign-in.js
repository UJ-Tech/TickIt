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
import { Button, TextField } from '../components/ui';
import { colors, radius, spacing, typography } from '../theme';

/** Seed account for local demos until auth is wired up. */
const DEMO_ACCOUNT = {
  email: 'sarah@studio.com',
  password: 'TickitDemo123!',
};

export default function SignInScreen() {
  const router = useRouter();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberDevice, setRememberDevice] = useState(true);
  const [errors, setErrors] = useState({});

  function handleBack() {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  }

  function handleUseDemo() {
    setEmail(DEMO_ACCOUNT.email);
    setPassword(DEMO_ACCOUNT.password);
    setErrors({});
  }

  function handleSignIn() {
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
    router.push('/today');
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
              Synchronize your focus blocks, deep work sprints, and mindful workspace seamlessly.
             </Text>
          </View>

          {/* Social Auth */}
          <View style={styles.socialGroup}>
            <Button
              label="Continue with Google"
              variant="secondary"
              leftIcon={<Ionicons name="logo-google" size={18} color={colors.text} />}
              onPress={() => router.push('/today')}
            />
            <Button
              label="Continue with Apple"
              variant="dark"
              leftIcon={<Ionicons name="logo-apple" size={20} color={colors.textOnDark} />}
              onPress={() => router.push('/today')}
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
              onRightPress={() => console.log('Forgot password — placeholder')}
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

            {/* Demo sample account */}
            <Pressable
              onPress={handleUseDemo}
              accessibilityRole="button"
              accessibilityLabel="Use demo account"
              style={({ pressed }) => [
                styles.demoRow,
                pressed && styles.demoPressed,
              ]}
            >
              <View style={styles.demoDot} />
              <View style={styles.demoCopy}>
                <Text style={styles.demoLabel}>Use demo account</Text>
                <Text style={styles.demoValue}>{DEMO_ACCOUNT.email}</Text>
              </View>
              <Text style={styles.demoAction}>Fill</Text>
            </Pressable>

            {/* Remember checkbox */}
            <Pressable
              style={styles.checkboxRow}
              onPress={() => setRememberDevice(!rememberDevice)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: rememberDevice }}
            >
              <View style={[styles.checkbox, rememberDevice && styles.checkboxChecked]}>
                {rememberDevice ? (
                  <Ionicons name="checkmark" size={14} color={colors.dark} />
                ) : null}
              </View>
              <Text style={styles.checkboxLabel}>Remember this device for 30 days</Text>
            </Pressable>

            <Button
              label="Sign In to Workspace"
              variant="primary"
              rightIcon={<Ionicons name="arrow-forward" size={18} color={colors.dark} />}
              onPress={handleSignIn}
              style={styles.submitButton}
            />
          </View>

          {/* Social Proof Card */}
          <View style={styles.proofCard}>
            <View style={styles.avatarRow}>
              <View style={[styles.avatar, { backgroundColor: colors.orange }]} />
              <View style={[styles.avatar, styles.avatarOverlap, { backgroundColor: colors.primaryLight }]} />
              <View style={[styles.avatar, styles.avatarOverlap, { backgroundColor: colors.success }]} />
              <View style={[styles.avatarCount, styles.avatarOverlap]}>
                <Text style={styles.avatarCountText}>+8k</Text>
              </View>
            </View>
            <View style={styles.proofText}>
              <Text style={styles.proofTitle}>Active Teams & Solopreneurs</Text>
              <Text style={styles.proofSubtitle} numberOfLines={1}>
                Over 1.4M pomodoros logged this week
              </Text>
            </View>
          </View>

          {/* Footer */}
          <View style={styles.footer}>
            <View style={styles.signupRow}>
              <Text style={styles.signupPrompt}>Don&apos;t have a Tickit workspace? </Text>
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