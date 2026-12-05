import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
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

import { ScreenFade } from '../components/warm';
import { useSession } from '../store/session';
import { hydrateTasks } from '../store/tasks';
import { joinWorkspace } from '../store/workspace';
import { colors, radii, shadows, spacing, type } from '../theme/tokens';

/**
 * Join a workspace with an invite code. Invites are tied to the invited email
 * address, so the signed-in account is shown up front to avoid a confusing
 * "wrong email" failure after submitting.
 */
export default function JoinWorkspaceScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams();
  const session = useSession();

  const [code, setCode] = useState(
    typeof params.code === 'string' ? params.code : '',
  );
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState('');

  const email = session.user?.email || 'this account';
  const canJoin = code.trim().length > 0 && !joining;

  function close() {
    if (router.canGoBack()) router.back();
    else router.replace('/today');
  }

  async function join() {
    if (!canJoin) return;

    setJoining(true);
    setError('');

    const result = await joinWorkspace(code);

    if (!result.ok) {
      setError(result.message);
      setJoining(false);
      return;
    }

    await hydrateTasks({ force: true });
    setJoining(false);
    router.replace('/today');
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
              <Text style={styles.headerTitle}>Join a workspace</Text>
              <Text style={styles.headerSub}>
                Enter the invite code a teammate shared with you
              </Text>
            </View>
          </View>

          <View style={styles.card}>
            <View style={styles.cardIcon}>
              <Ionicons name="key-outline" size={20} color={colors.primary} />
            </View>

            <Text style={styles.cardTitle}>Invite code</Text>
            <Text style={styles.cardDesc}>
              Codes are tied to the email they were sent to. You are signed in
              as {email}.
            </Text>

            <TextInput
              accessibilityLabel="Invite code"
              value={code}
              onChangeText={(value) => {
                setCode(value);
                if (error) setError('');
              }}
              placeholder="Paste your code"
              placeholderTextColor={colors.secondary}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="done"
              onSubmitEditing={join}
              style={styles.input}
            />

            {error ? <Text style={styles.error}>{error}</Text> : null}

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Join workspace"
              accessibilityState={{ disabled: !canJoin, busy: joining }}
              disabled={!canJoin}
              onPress={join}
              style={({ pressed }) => [
                styles.joinBtn,
                !canJoin && styles.joinBtnDisabled,
                pressed && canJoin && styles.btnPressed,
              ]}
            >
              {joining ? (
                <ActivityIndicator
                  size="small"
                  color={colors.onPrimaryContainer}
                />
              ) : (
                <Text style={styles.joinText}>Join workspace</Text>
              )}
            </Pressable>
          </View>

          <Text style={styles.hint}>
            No code yet? Ask a workspace owner or admin to send one from that
            workspace&apos;s Invite people screen.
          </Text>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back to Today"
            onPress={close}
            style={({ pressed }) => [styles.skip, pressed && styles.pressed]}
          >
            <Text style={styles.skipText}>Maybe later</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenFade>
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
  input: {
    marginTop: spacing.md,
    height: 48,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.lg,
    backgroundColor: colors.surfaceContainer,
    borderWidth: 1,
    borderColor: colors.outlineFaint,
    ...type.bodyMd,
    color: colors.onSurface,
  },
  error: {
    ...type.bodySm,
    color: '#ba1a1a',
    marginTop: spacing.sm,
  },
  joinBtn: {
    marginTop: spacing.md,
    height: 48,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primaryContainer,
    ...shadows.accent,
  },
  joinBtnDisabled: {
    opacity: 0.45,
  },
  btnPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.985 }],
  },
  joinText: {
    ...type.labelLg,
    color: colors.onPrimaryContainer,
  },
  hint: {
    ...type.bodySm,
    color: colors.secondary,
    lineHeight: 17,
    textAlign: 'center',
  },
  skip: {
    alignItems: 'center',
    paddingVertical: spacing.sm,
  },
  skipText: {
    ...type.labelMd,
    color: colors.secondary,
  },
  pressed: {
    opacity: 0.68,
  },
});
