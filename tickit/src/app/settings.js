import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import * as Updates from 'expo-updates';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  cancelAccountDeletion,
  createExport,
  fetchAccountDeletion,
  scheduleAccountDeletion,
} from '../api/client';
import {
  fetchLatestRelease,
  isNewerRelease,
} from '../api/releases';
import { ScreenFade, SyncPill } from '../components/warm';
import {
  getPreferencesSnapshot,
  hydratePreferences,
  retryPreferenceSync,
  setPreference,
  usePreferences,
} from '../store/preferences';
import { useProfile } from '../store/profile';
import { signOut, useSession } from '../store/session';
import { useWorkspace } from '../store/workspace';
import { useTasks, setTaskOfflineCopy } from '../store/tasks';
import { refreshTaskReminders } from '../store/reminders';
import { registerPushDevice } from '../store/push';
import { colors, radii, shadows, spacing, type } from '../theme/tokens';
import { displayNameFor, initialFor, roleFor } from '../utils/profile';

const TOGGLES = [
  {
    key: 'push',
    title: 'Task reminders',
    meta: 'Allow scheduled reminders on this device',
  },
  {
    key: 'quiet',
    title: 'Quiet hours',
    meta: 'Mute scheduled reminders from 8 PM to 7 AM',
  },
  {
    key: 'offline',
    title: 'Offline copy',
    meta: 'Keep a local cache on this device',
  },
];

const DAILY_FOCUS_GOAL_OPTIONS = [25, 45, 60, 90];

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const session = useSession();
  const profile = useProfile();
  const workspace = useWorkspace();
  const preferences = usePreferences();
  const { tasks } = useTasks();
  const [signingOut, setSigningOut] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [exporting, setExporting] = useState(null);
  const [exportMessage, setExportMessage] = useState('');
  const [exportError, setExportError] = useState('');
  const [deletion, setDeletion] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deletionMessage, setDeletionMessage] = useState('');
  const [deletionError, setDeletionError] = useState('');
  const [updateStatus, setUpdateStatus] = useState('idle');
  const [updateMessage, setUpdateMessage] = useState('');
  const [pendingRelease, setPendingRelease] = useState(null);

  useEffect(() => {
    hydratePreferences();
  }, []);

  useEffect(() => {
    if (session.demo || session.status !== 'authenticated') return undefined;

    let active = true;

    fetchAccountDeletion()
      .then((data) => {
        if (active) setDeletion(data?.deletion ?? null);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [session.demo, session.status]);

  const email = session.user?.email || 'Not signed in';
  const profileName = session.demo
    ? 'Demo account'
    : displayNameFor(session.user, profile);
  const profileRole = session.demo ? null : roleFor(session.user, profile);
  const profileInitial = initialFor(session.user, profile);
  const appVersion = Constants.expoConfig?.version || '1.0.0';

  // Manual update check. First ask Expo Updates for a JavaScript bundle; if
  // none exists, compare the installed native build with the published APK
  // manifest, because a new native build can only arrive as a fresh install.
  const checkForUpdates = async () => {
    if (updateStatus === 'checking' || updateStatus === 'downloading') return;

    if (Platform.OS === 'web') {
      setUpdateStatus('unavailable');
      setUpdateMessage(
        'Updates are available in the installed Android app, not in the browser.',
      );
      return;
    }

    setUpdateStatus('checking');
    setUpdateMessage('Checking for updates…');
    setPendingRelease(null);

    let otaError = null;

    if (Updates.isEnabled) {
      try {
        const check = await Updates.checkForUpdateAsync();

        if (check.isAvailable) {
          setUpdateStatus('downloading');
          setUpdateMessage('Downloading the latest update…');
          await Updates.fetchUpdateAsync();

          setUpdateStatus('ready');
          setUpdateMessage('Update downloaded. Restarting…');
          await Updates.reloadAsync();
          return;
        }
      } catch (error) {
        otaError = error;
      }
    }

    let releaseError = null;

    try {
      const release = await fetchLatestRelease();

      if (isNewerRelease(release)) {
        setPendingRelease(release);
        setUpdateStatus('available');
        setUpdateMessage(`Tickit ${release.version} is ready to download.`);
        return;
      }
    } catch (error) {
      releaseError = error;
    }

    if (otaError && releaseError) {
      setUpdateStatus('error');
      setUpdateMessage(
        otaError?.message ||
          releaseError?.message ||
          'Unable to check for updates right now.',
      );
      return;
    }

    if (!Updates.isEnabled) {
      setUpdateStatus('unavailable');
      setUpdateMessage(
        'Update checks run in the installed Android app, not a development build.',
      );
      return;
    }

    setUpdateStatus('current');
    setUpdateMessage('You are on the latest version.');
  };

  const openPendingDownload = async () => {
    if (!pendingRelease) return;

    setUpdateStatus('downloading');
    setUpdateMessage('Opening the download page…');

    try {
      await WebBrowser.openBrowserAsync(pendingRelease.apkUrl);
      setUpdateStatus('available');
      setUpdateMessage(`Tickit ${pendingRelease.version} is ready to download.`);
    } catch {
      setUpdateStatus('error');
      setUpdateMessage(
        'Could not open the download page. Try again from tickit.ujjwalit.co.in.',
      );
    }
  };

  const logOut = async () => {
    setSigningOut(true);
    await signOut();
    router.replace('/sign-in');
  };

  async function runExport(format) {
    if (session.demo || exporting) return;

    setExporting(format);
    setExportMessage('');
    setExportError('');

    try {
      await createExport(format);
      setExportMessage(`${format.toUpperCase()} export is ready.`);
      setExportOpen(false);
    } catch (error) {
      setExportError(error?.message || 'Unable to create the export.');
    } finally {
      setExporting(null);
    }
  }

  async function scheduleDelete() {
    if (deleting) return;

    setDeleting(true);
    setDeletionError('');
    setDeletionMessage('');

    try {
      const data = await scheduleAccountDeletion();
      setDeletion(data?.deletion ?? null);
      setConfirmDelete(false);
      setDeletionMessage(
        'Deletion scheduled. You can cancel any time before the 14 days pass.',
      );
    } catch (error) {
      setDeletionError(
        error?.message || 'Unable to schedule account deletion.',
      );
    } finally {
      setDeleting(false);
    }
  }

  async function cancelDelete() {
    if (deleting) return;

    setDeleting(true);
    setDeletionError('');
    setDeletionMessage('');

    try {
      await cancelAccountDeletion();
      setDeletion(null);
      setDeletionMessage('Account deletion cancelled.');
    } catch (error) {
      setDeletionError(error?.message || 'Unable to cancel deletion.');
    } finally {
      setDeleting(false);
    }
  }

  const cycleDailyFocusGoal = () => {
    const current = preferences.dailyFocusMinutesGoal;
    const index = DAILY_FOCUS_GOAL_OPTIONS.indexOf(current);
    const next = DAILY_FOCUS_GOAL_OPTIONS[
      (index + 1) % DAILY_FOCUS_GOAL_OPTIONS.length
    ];
    setPreference('dailyFocusMinutesGoal', next);
  };

  const changePreference = async (key, next) => {
    await setPreference(key, next);
    if (getPreferencesSnapshot()[key] !== next) return;

    if (key === 'offline') setTaskOfflineCopy(next);
    if (key === 'push' || key === 'quiet') {
      void refreshTaskReminders(tasks);
    }
    if (key === 'push' && next) void registerPushDevice(session);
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
              {profileInitial}
            </Text>
          </View>
          <View style={styles.profileCopy}>
            <Text style={styles.profileName}>{profileName}</Text>
            <Text style={styles.profileMeta}>
              {profileRole ? `${profileRole} · ` : ''}
              {email} ·{' '}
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
              onChange={(next) => changePreference(item.key, next)}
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
              onChange={(next) => changePreference(item.key, next)}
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

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Export personal archive"
            accessibilityState={{ expanded: exportOpen, disabled: session.demo }}
            disabled={session.demo}
            onPress={() => setExportOpen((open) => !open)}
            style={({ pressed }) => [
              styles.row,
              pressed && styles.pressed,
            ]}
          >
            <View style={styles.rowCopy}>
              <Text style={styles.rowTitle}>Export personal archive</Text>
              <Text style={styles.rowMeta}>
                {session.demo
                  ? 'Sign in to create an export'
                  : 'Markdown, JSON, or CSV snapshot'}
              </Text>
            </View>
            {session.demo ? (
              <Text style={styles.soonPill}>Sign in</Text>
            ) : (
              <Text style={styles.chevron}>{exportOpen ? '⌃' : '⌄'}</Text>
            )}
          </Pressable>

          {exportOpen && !session.demo ? (
            <View style={styles.exportPicker}>
              {['json', 'markdown', 'csv'].map((format) => (
                <Pressable
                  key={format}
                  accessibilityRole="button"
                  accessibilityLabel={`Export as ${format}`}
                  disabled={Boolean(exporting)}
                  onPress={() => runExport(format)}
                  style={({ pressed }) => [
                    styles.formatChip,
                    pressed && styles.pressed,
                  ]}
                >
                  {exporting === format ? (
                    <ActivityIndicator size="small" color={colors.primary} />
                  ) : (
                    <Text style={styles.formatText}>
                      {format.toUpperCase()}
                    </Text>
                  )}
                </Pressable>
              ))}
            </View>
          ) : null}

          {exportMessage ? (
            <Text style={styles.dataMessage}>{exportMessage}</Text>
          ) : null}
          {exportError ? (
            <Text style={styles.dataError}>{exportError}</Text>
          ) : null}
        </View>

        <Text style={styles.groupLabel}>FOCUS GOAL</Text>
        <View style={styles.group}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Daily focus target: ${preferences.dailyFocusMinutesGoal} minutes. Tap to change.`}
            onPress={cycleDailyFocusGoal}
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
          >
            <View style={styles.rowCopy}>
              <Text style={styles.rowTitle}>Daily completed focus</Text>
              <Text style={styles.rowMeta}>
                Uses time from completed focus sessions
              </Text>
            </View>
            <Text style={styles.goalValue}>
              {preferences.dailyFocusMinutesGoal}m
            </Text>
          </Pressable>
        </View>

        <Text style={styles.groupLabel}>APP &amp; UPDATES</Text>
        <View style={styles.group}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              updateStatus === 'available'
                ? 'Download the latest Tickit update'
                : 'Check for updates'
            }
            accessibilityState={{
              busy:
                updateStatus === 'checking' || updateStatus === 'downloading',
            }}
            disabled={
              updateStatus === 'checking' || updateStatus === 'downloading'
            }
            onPress={
              updateStatus === 'available'
                ? openPendingDownload
                : checkForUpdates
            }
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
          >
            <View style={styles.rowCopy}>
              <Text style={styles.rowTitle}>
                {updateStatus === 'available'
                  ? 'Download update'
                  : 'Check for updates'}
              </Text>
              <Text style={styles.rowMeta}>
                {updateStatus === 'error'
                  ? `Installed version ${appVersion}`
                  : updateMessage || `Installed version ${appVersion}`}
              </Text>
            </View>
            {updateStatus === 'checking' || updateStatus === 'downloading' ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <Text style={styles.chevron}>
                {updateStatus === 'available' ? '↓' : '›'}
              </Text>
            )}
          </Pressable>
          {updateStatus === 'error' ? (
            <Text style={styles.dataError}>{updateMessage}</Text>
          ) : null}
        </View>

        <Text style={styles.groupLabel}>ACCOUNT</Text>
        <View style={styles.group}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Change password"
            disabled={session.demo}
            onPress={() => router.push('/change-password')}
            style={({ pressed }) => [
              styles.row,
              pressed && styles.pressed,
            ]}
          >
            <View style={styles.rowCopy}>
              <Text style={styles.rowTitle}>Change password</Text>
              <Text style={styles.rowMeta}>
                {session.demo
                  ? 'Sign in to change your password'
                  : 'Update the password for this account'}
              </Text>
            </View>
            {session.demo ? (
              <Text style={styles.soonPill}>Sign in</Text>
            ) : (
              <Text style={styles.chevron}>›</Text>
            )}
          </Pressable>

          <View style={styles.row}>
            <View style={styles.rowCopy}>
              <Text style={styles.rowTitle}>
                {deletion ? 'Account deletion scheduled' : 'Delete account'}
              </Text>
              <Text style={styles.rowMeta}>
                {deletion
                  ? `Permanently deleted after ${new Date(
                      deletion.scheduled_for,
                    ).toLocaleDateString()}`
                  : 'Schedules a permanent deletion after 14 days'}
              </Text>
            </View>

            {deletion ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Cancel account deletion"
                disabled={deleting}
                onPress={cancelDelete}
                style={({ pressed }) => [
                  styles.keepBtn,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.keepBtnText}>
                  {deleting ? 'Cancelling…' : 'Cancel deletion'}
                </Text>
              </Pressable>
            ) : session.demo ? (
              <Text style={styles.soonPill}>Sign in</Text>
            ) : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Schedule account deletion"
                onPress={() => setConfirmDelete(true)}
                style={({ pressed }) => pressed && styles.pressed}
              >
                <Text style={styles.dangerLink}>Delete</Text>
              </Pressable>
            )}
          </View>

          {confirmDelete && !deletion ? (
            <View style={styles.confirmBox}>
              <Text style={styles.confirmTitle}>Schedule account deletion?</Text>
              <Text style={styles.confirmText}>
                Your profile, tasks and notes are permanently removed after 14
                days. You can cancel before then.
              </Text>

              <View style={styles.confirmActions}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Keep my account"
                  onPress={() => setConfirmDelete(false)}
                  style={({ pressed }) => [
                    styles.keepBtn,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={styles.keepBtnText}>Keep account</Text>
                </Pressable>

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Confirm account deletion"
                  disabled={deleting}
                  onPress={scheduleDelete}
                  style={({ pressed }) => [
                    styles.deleteBtn,
                    pressed && styles.pressed,
                  ]}
                >
                  {deleting ? (
                    <ActivityIndicator size="small" color={colors.white} />
                  ) : (
                    <Text style={styles.deleteBtnText}>Schedule deletion</Text>
                  )}
                </Pressable>
              </View>
            </View>
          ) : null}

          {deletionMessage ? (
            <Text style={styles.dataMessage}>{deletionMessage}</Text>
          ) : null}
          {deletionError ? (
            <Text style={styles.dataError}>{deletionError}</Text>
          ) : null}
        </View>

        <Text style={styles.legal}>
          Tickit uses server-side access controls and encrypted transport in
          production. Notes are not end-to-end encrypted. Turning off offline
          copy removes the local cache but keeps server data intact.
        </Text>

        <View style={styles.legalLinks}>
          <Pressable
            accessibilityRole="link"
            onPress={() => router.push('/legal?section=privacy')}
            style={({ pressed }) => [styles.legalLink, pressed && styles.pressed]}
          >
            <Text style={styles.legalLinkText}>Privacy Policy</Text>
          </Pressable>
          <Pressable
            accessibilityRole="link"
            onPress={() => router.push('/legal?section=terms')}
            style={({ pressed }) => [styles.legalLink, pressed && styles.pressed]}
          >
            <Text style={styles.legalLinkText}>Terms and Conditions</Text>
          </Pressable>
        </View>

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
  goalValue: {
    ...type.labelLg,
    fontSize: 11,
    color: colors.primary,
  },
  chevron: {
    fontSize: 16,
    color: colors.secondary,
  },
  exportPicker: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.hairline,
  },
  formatChip: {
    flex: 1,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.pill,
    backgroundColor: colors.amberSoft,
  },
  formatText: {
    ...type.labelSm,
    fontSize: 9,
    color: colors.primary,
  },
  dataMessage: {
    ...type.bodySm,
    fontSize: 10,
    color: colors.emerald,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
  },
  dataError: {
    ...type.bodySm,
    fontSize: 10,
    color: '#ba1a1a',
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
  },
  dangerLink: {
    ...type.labelMd,
    fontSize: 10.5,
    color: '#ba1a1a',
  },
  confirmBox: {
    padding: spacing.lg,
    gap: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.hairline,
    backgroundColor: '#fff5f4',
  },
  confirmTitle: {
    ...type.labelLg,
    fontSize: 12,
  },
  confirmText: {
    ...type.bodySm,
    fontSize: 10.5,
    lineHeight: 15,
    color: colors.secondary,
  },
  confirmActions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  keepBtn: {
    minHeight: 34,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceContainer,
  },
  keepBtnText: {
    ...type.labelSm,
    fontSize: 9.5,
    color: colors.onSurface,
  },
  deleteBtn: {
    flex: 1,
    minHeight: 34,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ba1a1a',
  },
  deleteBtnText: {
    ...type.labelSm,
    fontSize: 9.5,
    color: colors.white,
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
  legalLinks: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
    paddingHorizontal: spacing.xs,
  },
  legalLink: {
    paddingVertical: spacing.xs,
  },
  legalLinkText: {
    ...type.labelMd,
    fontSize: 10.5,
    color: colors.primary,
    textDecorationLine: 'underline',
  },
  logoutBtn: {
    alignItems: 'center',
    paddingVertical: 14,
    borderRadius: radii.pill,
    backgroundColor: '#fff1f0',
    borderWidth: 1,
    borderColor: '#f6d5d2',
    marginTop: spacing.sm,
  },
  logoutText: {
    ...type.labelMd,
    fontSize: 11.5,
    color: '#ba1a1a',
  },
  pressed: {
    opacity: 0.7,
  },
});
