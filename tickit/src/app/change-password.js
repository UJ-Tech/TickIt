import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { changePassword } from '../api/client';
import { ScreenFade } from '../components/warm';
import { useSession } from '../store/session';
import { colors, radii, shadows, spacing, type } from '../theme/tokens';

const MIN_PASSWORD_LENGTH = 8;

/**
 * Change the password of the signed-in account.
 *
 * The API re-checks the current password before updating, so a session left
 * open on a shared device cannot be used to take the account over.
 */
export default function ChangePasswordScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const session = useSession();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [changing, setChanging] = useState(false);
  const [updated, setUpdated] = useState(false);

  const email = session.user?.email || 'this account';
  const canSubmit =
    currentPassword.length > 0 &&
    newPassword.length > 0 &&
    confirmPassword.length > 0 &&
    !changing;

  function close() {
    if (router.canGoBack()) router.back();
    else router.replace('/settings');
  }

  function clearError(key) {
    if (errors[key]) {
      setErrors((prev) => ({ ...prev, [key]: null }));
    }
  }

  async function submit() {
    if (!canSubmit) return;

    const nextErrors = {};

    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      nextErrors.newPassword = `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
    }
    if (confirmPassword !== newPassword) {
      nextErrors.confirmPassword = 'Passwords do not match.';
    }
    if (newPassword && newPassword === currentPassword) {
      nextErrors.newPassword = 'Choose a password different from your current one.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    setFormError('');
    setChanging(true);

    try {
      await changePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setUpdated(true);
    } catch (error) {
      if (error?.code === 'invalid_current_password') {
        setErrors({ currentPassword: 'That is not your current password.' });
      } else if (error?.code === 'password_unchanged') {
        setErrors({
          newPassword: 'Choose a password different from your current one.',
        });
      } else {
        setFormError(error?.message || 'Unable to update your password.');
      }
    } finally {
      setChanging(false);
    }
  }

  return (
    <ScreenFade style={styles.root}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          style={styles.flex}
          contentContainerStyle={[
            styles.content,
            {
              paddingTop: insets.top + 14,
              paddingBottom: insets.bottom + spacing.xxl,
            },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.header}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close"
              onPress={close}
              style={({ pressed }) => [
                styles.closeBtn,
                pressed && styles.pressed,
              ]}
            >
              <Ionicons name="close" size={17} color={colors.onSurface} />
            </Pressable>

            <View style={styles.headerCopy}>
              <Text style={styles.headerTitle}>Change password</Text>
              <Text style={styles.headerSub}>For {email}</Text>
            </View>
          </View>

          {updated ? (
            <View style={styles.card}>
              <View style={[styles.cardIcon, styles.cardIconSuccess]}>
                <Ionicons
                  name="checkmark-circle"
                  size={20}
                  color={colors.emerald}
                />
              </View>

              <Text style={styles.cardTitle}>Password updated</Text>
              <Text style={styles.cardDesc}>
                Use the new password the next time you sign in. You stay signed
                in on this device.
              </Text>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Back to settings"
                onPress={close}
                style={({ pressed }) => [
                  styles.primaryBtn,
                  pressed && styles.btnPressed,
                ]}
              >
                <Text style={styles.primaryText}>Back to settings</Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.card}>
              <View style={styles.cardIcon}>
                <Ionicons name="lock-closed" size={20} color={colors.primary} />
              </View>

              <Text style={styles.cardTitle}>Current and new password</Text>
              <Text style={styles.cardDesc}>
                We check your current password first, then replace it with the
                new one.
              </Text>

              <Field
                label="Current password"
                value={currentPassword}
                placeholder="Your password"
                error={errors.currentPassword}
                autoComplete="current-password"
                onChangeText={(value) => {
                  setCurrentPassword(value);
                  clearError('currentPassword');
                  setFormError('');
                }}
              />

              <Field
                label="New password"
                value={newPassword}
                placeholder={`At least ${MIN_PASSWORD_LENGTH} characters`}
                error={errors.newPassword}
                autoComplete="new-password"
                onChangeText={(value) => {
                  setNewPassword(value);
                  clearError('newPassword');
                  setFormError('');
                }}
              />

              <Field
                label="Confirm new password"
                value={confirmPassword}
                placeholder="Re-enter the new password"
                error={errors.confirmPassword}
                autoComplete="new-password"
                onChangeText={(value) => {
                  setConfirmPassword(value);
                  clearError('confirmPassword');
                  setFormError('');
                }}
              />

              {formError ? (
                <Text style={styles.formError}>{formError}</Text>
              ) : null}

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Update password"
                accessibilityState={{ disabled: !canSubmit, busy: changing }}
                disabled={!canSubmit}
                onPress={submit}
                style={({ pressed }) => [
                  styles.primaryBtn,
                  !canSubmit && styles.primaryBtnDisabled,
                  pressed && canSubmit && styles.btnPressed,
                ]}
              >
                {changing ? (
                  <ActivityIndicator
                    size="small"
                    color={colors.onPrimaryContainer}
                  />
                ) : (
                  <Text style={styles.primaryText}>Update password</Text>
                )}
              </Pressable>
            </View>
          )}

          {session.demo ? (
            <Text style={styles.hint}>
              This is a demo session, so there is no account password to change.
            </Text>
          ) : (
            <Text style={styles.hint}>
              Forgot the current one? Log out and use “Forgot?” on the sign-in
              screen to reset it by email.
            </Text>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenFade>
  );
}

function Field({ label, error, ...props }) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.secondary}
        autoCapitalize="none"
        autoCorrect={false}
        secureTextEntry
        style={[styles.input, error && styles.inputError]}
        {...props}
      />
      {error ? <Text style={styles.fieldError}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.surface,
  },
  flex: {
    flex: 1,
  },
  content: {
    paddingHorizontal: spacing.xl,
    gap: spacing.lg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  headerCopy: {
    flex: 1,
  },
  headerTitle: {
    ...type.headlineSm,
    fontSize: 18,
  },
  headerSub: {
    ...type.bodySm,
    fontSize: 11,
    marginTop: 2,
    color: colors.secondary,
  },
  closeBtn: {
    width: 38,
    height: 38,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineFaint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    padding: spacing.lg,
    borderRadius: radii.xl,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
    ...shadows.card,
  },
  cardIcon: {
    width: 38,
    height: 38,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.amberSoft,
    marginBottom: spacing.md,
  },
  cardIconSuccess: {
    backgroundColor: colors.emeraldSoft,
  },
  cardTitle: {
    ...type.headlineSm,
    fontSize: 16,
  },
  cardDesc: {
    ...type.bodySm,
    color: colors.secondary,
    marginTop: 4,
    lineHeight: 17,
  },
  field: {
    marginTop: spacing.md,
  },
  fieldLabel: {
    ...type.labelMd,
    fontSize: 10,
    color: colors.secondary,
    marginBottom: 6,
    marginLeft: spacing.sm,
  },
  input: {
    height: 48,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.lg,
    backgroundColor: colors.surfaceContainer,
    borderWidth: 1,
    borderColor: colors.outlineFaint,
    ...type.bodyMd,
    color: colors.onSurface,
  },
  inputError: {
    borderColor: '#ba1a1a',
  },
  fieldError: {
    ...type.bodySm,
    color: '#ba1a1a',
    marginTop: 6,
    marginLeft: spacing.sm,
  },
  formError: {
    ...type.bodySm,
    color: '#ba1a1a',
    marginTop: spacing.md,
  },
  primaryBtn: {
    marginTop: spacing.lg,
    height: 48,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primaryContainer,
    ...shadows.accent,
  },
  primaryBtnDisabled: {
    opacity: 0.45,
  },
  btnPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.985 }],
  },
  primaryText: {
    ...type.labelLg,
    color: colors.onPrimaryContainer,
  },
  hint: {
    ...type.bodySm,
    color: colors.secondary,
    lineHeight: 17,
    textAlign: 'center',
  },
  pressed: {
    opacity: 0.68,
  },
});
