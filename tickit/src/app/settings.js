import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ScreenFade, SyncPill } from '../components/warm';
import {
  hydratePreferences,
  retryPreferenceSync,
  setPreference,
  usePreferences,
} from '../store/preferences';
import { signOut, useSession } from '../store/session';
import { useWorkspace } from '../store/workspace';
import { colors, radii, shadows, spacing, type } from '../theme/tokens';

const TOGGLES = [
  {
    key: 'push',
    title: 'Push notifications',
    meta: 'Assignments and approvals only',
  },
  {
    key: 'quiet',
    title: 'Quiet hours',
    meta: 'Silence pings from 8 PM to 7 AM',
  },
  {
    key: 'analytics',
    title: 'Usage analytics',
    meta: 'Share anonymous product signals',
  },
  {
    key: 'offline',
    title: 'Encrypted offline copy',
    meta: 'Keep a local-first cache on this device',
  },
];

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const session = useSession();
  const workspace = useWorkspace();
  const preferences = usePreferences();
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    hydratePreferences();
  }, []);

  const email = session.user?.email || 'demo@tickit.app';

  const logOut = async () => {
    setSigningOut(true);
    await signOut();
    router.replace('/sign-in');
  };

  return (
    <ScreenFade style={styles.root}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: insets.top + 14,
            paddingBottom: insets.bottom + spacing.xxl,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back"
            onPress={() => router.back()}
            style={({ pressed }) => [
              styles.backBtn,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.backGlyph}>‹</Text>
          </Pressable>
          <View style={styles.headerCopy}>
            <Text style={styles.title}>Settings &amp; Privacy</Text>
            <Text style={styles.subtitle}>You stay in control of your data</Text>
          </View>
          <SyncPill
            state={preferences.syncState}
            onRetry={retryPreferenceSync}
          />
        </View>

        <View style={styles.profileStrip}>
          <View style={styles.profileAvatar}>
            <Text style={styles.profileInitial}>
              {email.charAt(0).toUpperCase()}
            </Text>
          </View>
          <View style={styles.profileCopy}>
            <Text style={styles.profileName}>{email}</Text>
            <Text style={styles.profileMeta}>
              {workspace.name} ·{' '}
              {session.demo ? 'Demo session' : 'Signed in'}
            </Text>
          </View>
        </View>

        <Text style={styles.groupLabel}>NOTIFICATIONS</Text>
        <View style={styles.group}>
          {TOGGLES.slice(0, 2).map((item) => (
            <ToggleRow
              key={item.key}
              item={item}
              value={Boolean(preferences[item.key])}
              onChange={(next) => setPreference(item.key, next)}
            />
          ))}
        </View>

        <Text style={styles.groupLabel}>PRIVACY &amp; OFFLINE</Text>
        <View style={styles.group}>
          {TOGGLES.slice(2).map((item) => (
            <ToggleRow
              key={item.key}
              item={item}
              value={Boolean(preferences[item.key])}
              onChange={(next) => setPreference(item.key, next)}
            />
          ))}
        </View>

        <Text style={styles.groupLabel}>WORKSPACE &amp; DATA</Text>
        <View style={styles.group}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Switch workspace"
            onPress={() => router.push('/workspace-switcher')}
            style={({ pressed }) => [
              styles.row,
              pressed && styles.pressed,
            ]}
          >
            <View style={styles.rowCopy}>
              <Text style={styles.rowTitle}>Workspaces</Text>
              <Text style={styles.rowMeta}>Active space: {workspace.name}</Text>
            </View>
            <Text style={styles.chevron}>›</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Join a workspace"
            onPress={() => router.push('/join-workspace')}
            style={({ pressed }) => [
              styles.row,
              pressed && styles.pressed,
            ]}
          >
            <View style={styles.rowCopy}>
              <Text style={styles.rowTitle}>Join a workspace</Text>
              <Text style={styles.rowMeta}>
                Use an invite code from a teammate
              </Text>
            </View>
            <Text style={styles.chevron}>›</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Review sync conflict"
            onPress={() => router.push('/conflict-review')}
            style={({ pressed }) => [
              styles.row,
              pressed && styles.pressed,
            ]}
          >
            <View style={styles.rowCopy}>
              <Text style={styles.rowTitle}>Review a sync conflict</Text>
              <Text style={styles.rowMeta}>Compare local and server versions</Text>
            </View>
            <Text style={styles.chevron}>›</Text>
          </Pressable>

          <View style={styles.row}>
            <View style={styles.rowCopy}>
              <Text style={styles.rowTitle}>Export personal archive</Text>
              <Text style={styles.rowMeta}>Markdown, JSON, or CSV snapshot</Text>
            </View>
            <Text style={styles.soonPill}>Soon</Text>
          </View>
        </View>

        <Text style={styles.legal}>
          Your notes and sessions are end-to-end encrypted. Turning off offline
          copy removes the local cache but keeps server data intact.
        </Text>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Log out"
          disabled={signingOut}
          onPress={logOut}
          style={({ pressed }) => [
            styles.logoutBtn,
            pressed && styles.pressed,
          ]}
        >
          <Text style={styles.logoutText}>
            {signingOut ? 'Signing out…' : 'Log out'}
          </Text>
        </Pressable>
      </ScrollView>
    </ScreenFade>
  );
}

function ToggleRow({ item, value, onChange }) {
  return (
    <View style={styles.row}>
      <View style={styles.rowCopy}>
        <Text style={styles.rowTitle}>{item.title}</Text>
        <Text style={styles.rowMeta}>{item.meta}</Text>
      </View>
      <Switch
        accessibilityLabel={item.title}
        value={value}
        onValueChange={onChange}
        trackColor={{ false: colors.surfaceContainerHigh, true: '#f8c46a' }}
        thumbColor={value ? colors.primaryContainer : colors.white}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.surface,
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: spacing.xl,
    gap: spacing.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.sm,
  },
  headerCopy: {
    flex: 1,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineFaint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backGlyph: {
    fontSize: 22,
    lineHeight: 24,
    color: colors.onSurface,
    marginTop: -2,
  },
  title: {
    ...type.headlineSm,
    fontSize: 18,
  },
  subtitle: {
    ...type.bodySm,
    fontSize: 10.5,
    marginTop: 1,
  },
  profileStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radii.xl,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
    ...shadows.chip,
  },
  profileAvatar: {
    width: 42,
    height: 42,
    borderRadius: radii.pill,
    backgroundColor: '#ffe4b8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileInitial: {
    ...type.headlineSm,
    fontSize: 18,
    color: colors.onPrimaryContainer,
  },
  profileCopy: {
    flex: 1,
  },
  profileName: {
    ...type.labelLg,
    fontSize: 12.5,
  },
  profileMeta: {
    ...type.bodySm,
    fontSize: 10,
    marginTop: 1,
  },
  groupLabel: {
    ...type.labelSm,
    fontSize: 9,
    letterSpacing: 0.9,
    color: colors.secondary,
    marginTop: spacing.sm,
  },
  group: {
    borderRadius: radii.xl,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
    overflow: 'hidden',
    ...shadows.chip,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.hairline,
  },
  rowCopy: {
    flex: 1,
  },
  rowTitle: {
    ...type.labelLg,
    fontSize: 12,
  },
  rowMeta: {
    ...type.bodySm,
    fontSize: 10,
    marginTop: 1,
  },
  chevron: {
    fontSize: 16,
    color: colors.secondary,
  },
  soonPill: {
    ...type.labelSm,
    fontSize: 8.5,
    color: colors.secondary,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainer,
  },
  legal: {
    ...type.bodySm,
    fontSize: 9.5,
    lineHeight: 14,
    color: colors.secondary,
    paddingHorizontal: spacing.xs,
  },
  logoutBtn: {
    alignItems: 'center',
    paddingVertical: 14,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainerLow,
    marginTop: spacing.sm,
  },
  logoutText: {
    ...type.labelMd,
    fontSize: 11.5,
    color: colors.secondary,
  },
  pressed: {
    opacity: 0.7,
  },
});
