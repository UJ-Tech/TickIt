import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  cancelAccountDeletion,
  createExport,
  fetchAccountDeletion,
  fetchFocusSessions,
  scheduleAccountDeletion,
} from '../../api/client';
import {
  CheckGlyph,
  ScreenFade,
  WarmBottomBar,
  WarmHeader,
} from '../../components/warm';
import {
  formatDeepMinutes,
  isDoneStatus,
  TODAY_ORDINAL,
  weekDaysFor,
} from '../../data/tasks';
import { hydrateTasks, useTasks } from '../../store/tasks';
import { useFocus } from '../../store/focus';
import { usePreferences } from '../../store/preferences';
import { signOut, useSession } from '../../store/session';
import { saveProfile, useProfile } from '../../store/profile';
import { selectWorkspace, useWorkspace } from '../../store/workspace';
import { colors, radii, shadows, spacing, type } from '../../theme/tokens';
import { displayNameFor, initialFor, roleFor } from '../../utils/profile';

const MAX_BAR_MINUTES = 300;

function localDayKey(value) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
}

const GOVERNANCE_ROWS = [
  {
    key: 'offline',
    title: 'Offline Sync & Local Storage',
    meta: 'Synced across your devices',
    glyph: '▤',
  },
  {
    key: 'privacy',
    title: 'Privacy & Data Controls',
    meta: 'Manage your account data settings',
    glyph: '◈',
  },
  {
    key: 'export',
    title: 'Export Personal Archive',
    meta: 'Markdown, JSON, or CSV snapshot',
    glyph: '⇩',
  },
];

export default function MeScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const session = useSession();
  const profile = useProfile();
  const workspace = useWorkspace();
  const preferences = usePreferences();
  const { tasks } = useTasks();
  const focusTimer = useFocus();
  // Focus history is derived from the loaded snapshot rather than kept as a
  // separate loading flag, so the fetch effect never has to set state
  // synchronously and cascade a render.
  const [focusHistory, setFocusHistory] = useState({
    workspaceId: null,
    sessions: [],
    state: 'idle',
  });
  const [activeChip, setActiveChip] = useState(null);
  const [signingOut, setSigningOut] = useState(false);
  const [exportBusy, setExportBusy] = useState(false);
  const [exportNote, setExportNote] = useState('');
  const [exportError, setExportError] = useState('');
  const [deletion, setDeletion] = useState(null);
  const [deletionBusy, setDeletionBusy] = useState(false);
  const [deletionNote, setDeletionNote] = useState('');
  const [deletionError, setDeletionError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [editingProfile, setEditingProfile] = useState(false);
  const [draftName, setDraftName] = useState('');
  const [draftRole, setDraftRole] = useState('');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileError, setProfileError] = useState('');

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

  const focusEnabled =
    !session.demo && session.status === 'authenticated' && Boolean(workspace.id);
  const focusLoaded = focusHistory.workspaceId === workspace.id;

  const focusSessions = focusLoaded ? focusHistory.sessions : [];
  const focusHistoryState = !focusEnabled
    ? 'ready'
    : focusLoaded
      ? focusHistory.state
      : 'loading';

  useEffect(() => {
    if (!focusEnabled) return undefined;

    const workspaceId = workspace.id;
    let active = true;

    fetchFocusSessions(workspaceId, { mine: true })
      .then((data) => {
        if (!active) return;
        setFocusHistory({
          workspaceId,
          sessions: Array.isArray(data?.sessions) ? data.sessions : [],
          state: 'ready',
        });
      })
      .catch(() => {
        if (!active) return;
        setFocusHistory({ workspaceId, sessions: [], state: 'error' });
      });

    return () => {
      active = false;
    };
  }, [focusEnabled, workspace.id]);

  // The completed session write is sent as the timer reaches zero. Refresh
  // after that request has had time to settle so today's logged hours update
  // without leaving and reopening Me.
  useEffect(() => {
    if (!focusEnabled || focusTimer.remaining !== 0) return undefined;
    const workspaceId = workspace.id;
    const timer = setTimeout(() => {
      fetchFocusSessions(workspaceId, { mine: true })
        .then((data) => {
          if (workspace.id !== workspaceId) return;
          setFocusHistory({
            workspaceId,
            sessions: Array.isArray(data?.sessions) ? data.sessions : [],
            state: 'ready',
          });
        })
        .catch(() => {});
    }, 1200);
    return () => clearTimeout(timer);
  }, [focusEnabled, focusTimer.remaining, workspace.id]);

  const user = session.user;
  const displayName = session.demo
    ? 'Demo account'
    : displayNameFor(user, profile);
  const role = session.demo ? null : roleFor(user, profile);
  const initial = initialFor(user, profile);

  const beginProfileEdit = () => {
    setDraftName(session.demo ? 'Demo account' : displayName);
    setDraftRole(role || '');
    setProfileError('');
    setEditingProfile(true);
  };

  const cancelProfileEdit = () => {
    if (profileSaving) return;
    setEditingProfile(false);
    setProfileError('');
  };

  const submitProfile = async () => {
    const name = draftName.trim();
    if (!name) {
      setProfileError('Enter the name you want people to see.');
      return;
    }
    if (name.length > 80 || draftRole.trim().length > 80) {
      setProfileError('Keep your name and role under 80 characters.');
      return;
    }

    setProfileSaving(true);
    setProfileError('');
    const result = await saveProfile({ name, job_title: draftRole });
    setProfileSaving(false);
    if (!result.ok) {
      setProfileError(result.message || 'Unable to save your profile.');
      return;
    }
    setEditingProfile(false);
  };

  const week = weekDaysFor(TODAY_ORDINAL);
  const focusMinutesByDay = focusSessions.reduce((minutesByDay, focusSession) => {
    if (
      focusSession?.status !== 'completed' ||
      Number(focusSession.actual_seconds) <= 0
    ) {
      return minutesByDay;
    }

    const when = new Date(focusSession.ended_at || focusSession.started_at);
    if (Number.isNaN(when.getTime())) return minutesByDay;

    const dayKey = localDayKey(when);
    if (!dayKey) return minutesByDay;
    minutesByDay[dayKey] =
      (minutesByDay[dayKey] || 0) + Number(focusSession.actual_seconds) / 60;
    return minutesByDay;
  }, {});
  const liveFocusMinutes = (() => {
    const started = focusTimer.startedAt ? new Date(focusTimer.startedAt) : null;
    if (!started || localDayKey(started) !== localDayKey(new Date())) return 0;
    const completedIntervals = focusTimer.intervalIndex || 0;
    const currentInterval = focusTimer.phase === 'break'
      ? focusTimer.focusMinutes
      : Math.max(0, focusTimer.focusMinutes - focusTimer.remaining / 60);
    return Math.max(0, Math.round(completedIntervals * focusTimer.focusMinutes + currentInterval));
  })();
  const doneTasksByDay = tasks.reduce((counts, task) => {
    if (task.ordinal == null || !isDoneStatus(task.status)) return counts;
    counts[task.ordinal] = (counts[task.ordinal] || 0) + 1;
    return counts;
  }, {});
  const dayStats = week.map((day) => ({
    ...day,
    minutes: Math.round((focusMinutesByDay[day.key] || 0) + (day.ordinal === TODAY_ORDINAL ? liveFocusMinutes : 0)),
    tasksDone: doneTasksByDay[day.ordinal] || 0,
  }));

  const todayFocusMinutes = dayStats.find(
    (day) => day.ordinal === TODAY_ORDINAL,
  )?.minutes || 0;
  const todayTasksDone = doneTasksByDay[TODAY_ORDINAL] || 0;
  const dailyFocusGoal = preferences.dailyFocusMinutesGoal || 60;

  const goals = [
    {
      key: 'focus',
      title: `Focus for ${formatDeepMinutes(dailyFocusGoal)} today`,
      meta:
        focusHistoryState === 'loading'
          ? 'Loading completed focus sessions...'
          : focusHistoryState === 'error'
            ? 'Focus history is unavailable while offline'
            : `${formatDeepMinutes(todayFocusMinutes)} logged from completed sessions`,
      done: todayFocusMinutes >= dailyFocusGoal,
      progress: `${Math.min(
        100,
        Math.round((todayFocusMinutes / dailyFocusGoal) * 100),
      )}%`,
    },
  ];
  const goalsDone = goals.filter((goal) => goal.done).length;

  // Consecutive days with completed focus time, counting from today (or the
  // most recent completed day when today's first session has not started).
  let streak = 0;
  const streakDay = new Date();
  streakDay.setHours(0, 0, 0, 0);
  if (!focusMinutesByDay[localDayKey(streakDay)]) {
    streakDay.setDate(streakDay.getDate() - 1);
  }
  while (focusMinutesByDay[localDayKey(streakDay)] > 0) {
    streak += 1;
    streakDay.setDate(streakDay.getDate() - 1);
  }

  const peakSession = focusSessions
    .filter(
      (item) => item.status === 'completed' && Number(item.actual_seconds) > 0,
    )
    .sort((a, b) => Number(b.actual_seconds) - Number(a.actual_seconds))[0];
  const peakLabel = peakSession?.started_at
    ? new Date(peakSession.started_at).toLocaleTimeString([], {
        hour: 'numeric',
        minute: '2-digit',
      })
    : 'Not set';

  const workspaceChips = workspace.workspaces.length
    ? workspace.workspaces.map((item) => ({
        id: item.id,
        name: item.name,
        remote: true,
      }))
    : [
        { id: null, name: workspace.name, remote: false },
        ...(session.demo
          ? [
              { id: null, name: 'Personal', remote: false },
              { id: null, name: 'Ops B', remote: false },
            ]
          : []),
      ];

  const currentChip =
    activeChip ||
    workspaceChips.find((chip) => chip.name === workspace.name)?.id ||
    workspaceChips[0]?.id ||
    workspaceChips[0]?.name;

  const chooseWorkspace = async (chip) => {
    setActiveChip(chip.id || chip.name);
    if (chip.remote && chip.id) {
      selectWorkspace(chip.id);
      await hydrateTasks({ force: true });
    }
  };

  const logOut = async () => {
    setSigningOut(true);
    await signOut();
    router.replace('/sign-in');
  };

  const exportArchive = async () => {
    if (exportBusy) return;

    if (session.demo) {
      router.push('/settings');
      return;
    }

    setExportBusy(true);
    setExportNote('');
    setExportError('');

    try {
      await createExport('json');
      setExportNote('JSON export is ready.');
    } catch (error) {
      setExportError(error?.message || 'Unable to create the export.');
    } finally {
      setExportBusy(false);
    }
  };

  const scheduleDelete = async () => {
    if (deletionBusy) return;

    setDeletionBusy(true);
    setDeletionError('');
    setDeletionNote('');

    try {
      const data = await scheduleAccountDeletion();
      setDeletion(data?.deletion ?? null);
      setConfirmDelete(false);
      setDeletionNote(
        'Deletion scheduled. You can cancel before the 14 days pass.',
      );
    } catch (error) {
      setDeletionError(
        error?.message || 'Unable to schedule account deletion.',
      );
    } finally {
      setDeletionBusy(false);
    }
  };

  const cancelDelete = async () => {
    if (deletionBusy) return;

    setDeletionBusy(true);
    setDeletionError('');
    setDeletionNote('');

    try {
      await cancelAccountDeletion();
      setDeletion(null);
      setDeletionNote('Account deletion cancelled.');
    } catch (error) {
      setDeletionError(error?.message || 'Unable to cancel deletion.');
    } finally {
      setDeletionBusy(false);
    }
  };

  const onGovernance = (row) => {
    if (row.key === 'export') {
      exportArchive();
      return;
    }

    if (row.key === 'deletion') {
      if (deletion) cancelDelete();
      else setConfirmDelete(true);
      return;
    }

    router.push('/settings');
  };

  const governanceRows = [
    ...GOVERNANCE_ROWS,
    deletion
      ? {
          key: 'deletion',
          title: 'Account Deletion Scheduled',
          meta: `Tap to cancel · ${new Date(
            deletion.scheduled_for,
          ).toLocaleDateString()}`,
          glyph: '⊗',
        }
      : {
          key: 'deletion',
          title: 'Delete Account',
          meta: '14-day grace period',
          glyph: '⊗',
        },
  ];

  return (
    <ScreenFade style={styles.root}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: insets.top + 10,
            paddingBottom: 208 + insets.bottom,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <WarmHeader
          workspace={workspace.name}
          profileLabel={initial}
          onSearch={() => router.push('/search')}
        />

        <View style={styles.profileCard}>
          <View style={styles.profileAvatar}>
            <Text style={styles.profileInitial}>{initial}</Text>
            <View style={styles.verified} />
          </View>
          <View style={styles.profileCopy}>
            <Text style={styles.profileName}>{displayName}</Text>
            {role ? (
              <Text style={styles.profileRole} numberOfLines={1}>
                {role}
              </Text>
            ) : null}
          </View>
          {!session.demo ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Edit profile"
              onPress={beginProfileEdit}
              style={({ pressed }) => [
                styles.profileEditBtn,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.profileEditText}>Edit</Text>
            </Pressable>
          ) : null}
        </View>

        {editingProfile ? (
          <View style={styles.profileEditor}>
            <Text style={styles.profileEditorTitle}>Your profile</Text>
            <Text style={styles.profileEditorHint}>
              Your role is a profile title, not a workspace permission.
            </Text>
            <TextInput
              accessibilityLabel="Your name"
              value={draftName}
              onChangeText={(value) => {
                setDraftName(value);
                if (profileError) setProfileError('');
              }}
              placeholder="Your name"
              placeholderTextColor={colors.secondary}
              autoCapitalize="words"
              maxLength={80}
              style={styles.profileInput}
            />
            <TextInput
              accessibilityLabel="Your role or title"
              value={draftRole}
              onChangeText={(value) => {
                setDraftRole(value);
                if (profileError) setProfileError('');
              }}
              placeholder="e.g. Product designer"
              placeholderTextColor={colors.secondary}
              maxLength={80}
              style={styles.profileInput}
            />
            {profileError ? (
              <Text style={styles.profileEditorError}>{profileError}</Text>
            ) : null}
            <View style={styles.profileEditorActions}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Cancel profile editing"
                disabled={profileSaving}
                onPress={cancelProfileEdit}
                style={({ pressed }) => [
                  styles.profileCancelBtn,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.profileCancelText}>Cancel</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Save profile"
                accessibilityState={{ busy: profileSaving }}
                disabled={profileSaving}
                onPress={submitProfile}
                style={({ pressed }) => [
                  styles.profileSaveBtn,
                  pressed && !profileSaving && styles.pressed,
                ]}
              >
                {profileSaving ? (
                  <ActivityIndicator size="small" color={colors.white} />
                ) : (
                  <Text style={styles.profileSaveText}>Save profile</Text>
                )}
              </Pressable>
            </View>
          </View>
        ) : null}

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chips}
        >
          {workspaceChips.map((chip) => {
            const active = chip.id
              ? chip.id === currentChip
              : chip.name === currentChip ||
                (!currentChip && chip.name === workspace.name);
            return (
              <Pressable
                key={`${chip.name}-${chip.id ?? 'local'}`}
                accessibilityRole="button"
                accessibilityLabel={`Switch to ${chip.name}`}
                accessibilityState={{ selected: active }}
                onPress={() => chooseWorkspace(chip)}
                style={({ pressed }) => [
                  styles.wsChip,
                  active && styles.wsChipActive,
                  pressed && styles.pressed,
                ]}
              >
                <View
                  style={[styles.wsDot, active && styles.wsDotActive]}
                />
                <Text
                  style={[
                    styles.wsChipText,
                    active && styles.wsChipTextActive,
                  ]}
                >
                  {chip.name}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={styles.momentumCard}>
          <View style={styles.momentumTop}>
            <View>
              <Text style={styles.momentumKicker}>ACTIVE MOMENTUM</Text>
              <Text style={styles.momentumValue}>
                {streak} {streak === 1 ? 'Day' : 'Days'}
              </Text>
            </View>

            <View style={styles.unbrokenPill}>
              <Text style={styles.unbrokenText}>
                {streak > 0 ? 'Unbroken' : 'Start today'}
              </Text>
            </View>

            <View style={styles.peakWrap}>
              <Text style={styles.momentumKicker}>PEAK{'\n'}WINDOW</Text>
              <Text style={styles.peakValue}>{peakLabel}</Text>
            </View>
          </View>

          <View style={styles.momentumBars}>
            {dayStats.map((day) => {
              const isToday = day.ordinal === TODAY_ORDINAL;
              const height =
                18 +
                Math.min(1, day.minutes / MAX_BAR_MINUTES) * 46;

              return (
                <View key={day.key} style={styles.momentumBarCol}>
                  <Text style={styles.momentumBarDay}>
                    {day.weekdayIndex === 0
                      ? 'S'
                      : day.weekdayIndex === 6
                        ? 'S'
                        : 'MTWTF'[day.weekdayIndex - 1]}
                  </Text>
                  <View
                    style={[
                      styles.momentumBar,
                      { height },
                      isToday && styles.momentumBarToday,
                    ]}
                  >
                    <Text
                      style={[
                        styles.momentumBarTime,
                        isToday && styles.momentumBarTimeToday,
                      ]}
                    >
                      {day.minutes ? formatDeepMinutes(day.minutes) : '–'}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>
          <View style={styles.momentumSummary}>
            <Text style={styles.momentumSummaryText}>
              {todayTasksDone} {todayTasksDone === 1 ? 'task' : 'tasks'} done today
            </Text>
            <Text style={styles.momentumSummaryText}>
              {formatDeepMinutes(todayFocusMinutes)} worked today
            </Text>
          </View>
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Daily Focus Goals</Text>
          <View style={styles.goalScore}>
            <Text style={styles.goalScoreText}>
              {goalsDone} of {goals.length}
            </Text>
            <Text style={styles.goalScoreSub}>completed</Text>
          </View>
          <Text style={styles.resetText}>Resets{'\n'}midnight</Text>
        </View>

        <View style={styles.goalList}>
          {goals.map((goal) => (
            <View key={goal.key} style={styles.goalCard}>
              <View
                style={[styles.goalIcon, goal.done && styles.goalIconDone]}
              >
                {goal.done ? (
                  <CheckGlyph color={colors.white} size={13} />
                ) : (
                  <Text style={styles.goalRing}>◔</Text>
                )}
              </View>

              <View style={styles.goalCopy}>
                <Text
                  style={[styles.goalTitle, goal.done && styles.goalTitleDone]}
                  numberOfLines={1}
                >
                  {goal.title}
                </Text>
                <Text style={styles.goalMeta} numberOfLines={1}>
                  {goal.meta}
                </Text>
              </View>

              {goal.done ? (
                <Text style={styles.goalDone}>Done</Text>
              ) : goal.progress ? (
                <View style={styles.inProgressPill}>
                  <Text style={styles.inProgressText}>In progress</Text>
                </View>
              ) : null}
            </View>
          ))}
        </View>

        <Text style={styles.governanceTitle}>Governance &amp; Data</Text>

        <View style={styles.governanceList}>
          {governanceRows.map((row) => (
            <Pressable
              key={row.key}
              accessibilityRole="button"
              accessibilityLabel={row.title}
              onPress={() => onGovernance(row)}
              style={({ pressed }) => [
                styles.governanceRow,
                pressed && styles.pressed,
              ]}
            >
              <View style={styles.governanceIcon}>
                <Text style={styles.governanceGlyph}>{row.glyph}</Text>
              </View>
              <View style={styles.governanceCopy}>
                <Text style={styles.governanceRowTitle}>{row.title}</Text>
                <Text style={styles.governanceMeta} numberOfLines={1}>
                  {row.meta}
                </Text>
              </View>
              <Text style={styles.chevron}>›</Text>
            </Pressable>
          ))}
        </View>

        {exportNote ? (
          <Text style={styles.dataNote}>{exportNote}</Text>
        ) : null}
        {exportError ? (
          <Text style={styles.dataError}>{exportError}</Text>
        ) : null}
        {deletionNote ? (
          <Text style={styles.dataNote}>{deletionNote}</Text>
        ) : null}
        {deletionError ? (
          <Text style={styles.dataError}>{deletionError}</Text>
        ) : null}

        {confirmDelete && !deletion ? (
          <View style={styles.confirmCard}>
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
                disabled={deletionBusy}
                onPress={scheduleDelete}
                style={({ pressed }) => [
                  styles.deleteBtn,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.deleteBtnText}>
                  {deletionBusy ? 'Scheduling…' : 'Schedule deletion'}
                </Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="App preferences and haptics"
          onPress={() => router.push('/settings')}
          style={({ pressed }) => [
            styles.preferencesBtn,
            pressed && styles.pressed,
          ]}
        >
          <Text style={styles.preferencesText}>
            ⚙{'  '}App Preferences &amp; Haptics
          </Text>
        </Pressable>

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
            {signingOut ? 'Signing out…' : '⇥  Log Out'}
          </Text>
        </Pressable>
      </ScrollView>

      <View
        style={[
          styles.bottomWrap,
          { paddingBottom: Math.max(insets.bottom, 12) },
        ]}
        pointerEvents="box-none"
      >
        <WarmBottomBar active="Me" />
      </View>
    </ScreenFade>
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
  },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radii.xl,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
    marginBottom: spacing.md,
    ...shadows.chip,
  },
  profileAvatar: {
    width: 48,
    height: 48,
    borderRadius: radii.pill,
    backgroundColor: '#ffe4b8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileInitial: {
    ...type.headlineSm,
    fontSize: 20,
    color: colors.onPrimaryContainer,
  },
  verified: {
    position: 'absolute',
    bottom: -1,
    right: -1,
    width: 14,
    height: 14,
    borderRadius: radii.pill,
    backgroundColor: '#22c55e',
    borderWidth: 2,
    borderColor: colors.surfaceContainerLowest,
  },
  profileCopy: {
    flex: 1,
  },
  profileName: {
    ...type.headlineSm,
    fontSize: 16,
  },
  profileRole: {
    ...type.bodySm,
    fontSize: 11,
    marginTop: 1,
  },
  profileEditBtn: {
    minHeight: 32,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileEditText: {
    ...type.labelMd,
    fontSize: 10.5,
    color: colors.primary,
  },
  profileEditor: {
    gap: spacing.sm,
    padding: spacing.lg,
    borderRadius: radii.xl,
    backgroundColor: colors.surfaceContainerLow,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
    marginTop: -spacing.xs,
    marginBottom: spacing.md,
  },
  profileEditorTitle: {
    ...type.labelLg,
    fontSize: 13,
    color: colors.onSurface,
  },
  profileEditorHint: {
    ...type.bodySm,
    fontSize: 10.5,
    color: colors.secondary,
    marginBottom: spacing.xs,
  },
  profileInput: {
    minHeight: 46,
    paddingHorizontal: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
    ...type.bodyMd,
    color: colors.onSurface,
  },
  profileEditorError: {
    ...type.bodySm,
    fontSize: 10.5,
    color: '#ba1a1a',
  },
  profileEditorActions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  profileCancelBtn: {
    minHeight: 38,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileCancelText: {
    ...type.labelMd,
    fontSize: 10.5,
    color: colors.onSurface,
  },
  profileSaveBtn: {
    flex: 1,
    minHeight: 38,
    borderRadius: radii.pill,
    backgroundColor: colors.primaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileSaveText: {
    ...type.labelMd,
    fontSize: 10.5,
    color: colors.onPrimaryFixed,
  },
  chips: {
    gap: spacing.sm,
    paddingRight: spacing.xl,
    marginBottom: spacing.lg,
  },
  wsChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.lg,
    paddingVertical: 9,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
  },
  wsChipActive: {
    backgroundColor: colors.inverseSurface,
    borderColor: colors.inverseSurface,
  },
  wsDot: {
    width: 6,
    height: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.primaryContainer,
  },
  wsDotActive: {
    backgroundColor: colors.primaryContainer,
  },
  wsChipText: {
    ...type.labelMd,
    fontSize: 11,
    color: colors.onSurface,
  },
  wsChipTextActive: {
    color: colors.white,
  },
  momentumCard: {
    borderRadius: radii.xl,
    backgroundColor: '#f6a723',
    padding: spacing.lg,
    marginBottom: spacing.xl,
    ...shadows.card,
  },
  momentumTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  momentumKicker: {
    ...type.labelSm,
    fontSize: 9,
    letterSpacing: 0.8,
    color: 'rgba(42,23,0,0.6)',
  },
  momentumValue: {
    ...type.headlineMd,
    fontSize: 22,
    color: colors.onPrimaryFixed,
  },
  unbrokenPill: {
    paddingHorizontal: spacing.md,
    paddingVertical: 5,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255,255,255,0.35)',
    marginTop: 4,
  },
  unbrokenText: {
    ...type.labelMd,
    fontSize: 10.5,
    color: colors.onPrimaryFixed,
  },
  peakWrap: {
    alignItems: 'flex-end',
  },
  peakValue: {
    ...type.labelLg,
    fontSize: 14,
    color: colors.onPrimaryFixed,
  },
  momentumBars: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 4,
    marginTop: spacing.md,
  },
  momentumSummary: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.sm,
    flexWrap: 'wrap',
    marginTop: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: 'rgba(42,23,0,0.14)',
  },
  momentumSummaryText: {
    ...type.labelMd,
    fontSize: 10,
    color: '#3d290d',
  },
  momentumBarCol: {
    flex: 1,
    alignItems: 'center',
    gap: 3,
  },
  momentumBarDay: {
    ...type.labelSm,
    fontSize: 9,
    color: 'rgba(42,23,0,0.55)',
  },
  momentumBar: {
    width: '100%',
    borderRadius: radii.sm,
    backgroundColor: 'rgba(255,255,255,0.45)',
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 4,
  },
  momentumBarToday: {
    backgroundColor: colors.onPrimaryFixed,
  },
  momentumBarTime: {
    ...type.labelSm,
    fontSize: 8,
    letterSpacing: 0,
    color: 'rgba(42,23,0,0.65)',
  },
  momentumBarTimeToday: {
    color: colors.primaryContainer,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  sectionTitle: {
    ...type.headlineSm,
    fontSize: 16,
    flex: 1,
  },
  goalScore: {
    paddingHorizontal: spacing.md,
    paddingVertical: 4,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainer,
    alignItems: 'center',
  },
  goalScoreText: {
    ...type.labelSm,
    fontSize: 9,
    color: colors.onSecondaryContainer,
  },
  goalScoreSub: {
    ...type.labelSm,
    fontSize: 7.5,
    color: colors.onSecondaryContainer,
  },
  resetText: {
    ...type.bodySm,
    fontSize: 9,
    color: colors.secondary,
    textAlign: 'right',
  },
  goalList: {
    gap: spacing.sm,
    marginBottom: spacing.xl,
  },
  goalCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radii.lg,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
    ...shadows.chip,
  },
  goalIcon: {
    width: 32,
    height: 32,
    borderRadius: radii.pill,
    backgroundColor: colors.amberSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  goalIconDone: {
    backgroundColor: '#6fe0b4',
  },
  goalRing: {
    fontSize: 14,
    color: '#8a5a00',
  },
  goalCopy: {
    flex: 1,
  },
  goalTitle: {
    ...type.labelLg,
    fontSize: 12,
  },
  goalTitleDone: {
    textDecorationLine: 'line-through',
    color: colors.secondary,
  },
  goalMeta: {
    ...type.bodySm,
    fontSize: 10,
    marginTop: 1,
  },
  goalDone: {
    ...type.labelLg,
    fontSize: 11,
    color: colors.emerald,
  },
  inProgressPill: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainer,
  },
  inProgressText: {
    ...type.labelSm,
    fontSize: 9,
    color: colors.onSecondaryContainer,
  },
  telemetryCard: {
    borderRadius: radii.xl,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
    padding: spacing.lg,
    marginBottom: spacing.xl,
    ...shadows.card,
  },
  telemetryHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  telemetryKicker: {
    ...type.labelSm,
    fontSize: 9,
    letterSpacing: 0.8,
    color: colors.secondary,
  },
  telemetryValue: {
    ...type.headlineMd,
    fontSize: 21,
  },
  telemetryValueMuted: {
    ...type.bodySm,
    fontSize: 11,
    color: colors.secondary,
  },
  deltaPill: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radii.pill,
    backgroundColor: '#b8f5d8',
  },
  deltaText: {
    ...type.labelSm,
    fontSize: 9,
    color: '#006c49',
  },
  telemetryBars: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 5,
    marginTop: spacing.lg,
  },
  telemetryCol: {
    flex: 1,
    alignItems: 'center',
    gap: 3,
  },
  telemetryMinutes: {
    ...type.labelSm,
    fontSize: 8.5,
    letterSpacing: 0,
    color: colors.secondary,
  },
  telemetryBar: {
    width: '68%',
    borderRadius: radii.pill,
    backgroundColor: '#fde3c0',
  },
  telemetryBarToday: {
    backgroundColor: colors.primaryContainer,
  },
  telemetryDay: {
    ...type.labelSm,
    fontSize: 9,
    color: colors.secondary,
  },
  telemetryFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: spacing.md,
  },
  precisionDot: {
    width: 6,
    height: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.emerald,
  },
  precisionText: {
    ...type.bodySm,
    fontSize: 10.5,
    color: colors.secondary,
  },
  biometricPill: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.md,
    paddingVertical: 4,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainer,
    marginTop: spacing.sm,
  },
  biometricText: {
    ...type.labelSm,
    fontSize: 9,
    color: colors.onSecondaryContainer,
  },
  governanceTitle: {
    ...type.headlineSm,
    fontSize: 16,
    marginBottom: spacing.md,
  },
  governanceList: {
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  governanceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radii.lg,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
    ...shadows.chip,
  },
  governanceIcon: {
    width: 32,
    height: 32,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  governanceGlyph: {
    fontSize: 13,
    color: colors.onSurface,
  },
  governanceCopy: {
    flex: 1,
  },
  governanceRowTitle: {
    ...type.labelLg,
    fontSize: 11.5,
  },
  governanceMeta: {
    ...type.bodySm,
    fontSize: 9.5,
    marginTop: 1,
  },
  chevron: {
    fontSize: 16,
    color: colors.secondary,
  },
  dataNote: {
    ...type.bodySm,
    fontSize: 10,
    color: colors.emerald,
    marginTop: -spacing.xs,
    marginBottom: spacing.sm,
  },
  dataError: {
    ...type.bodySm,
    fontSize: 10,
    color: '#ba1a1a',
    marginTop: -spacing.xs,
    marginBottom: spacing.sm,
  },
  confirmCard: {
    padding: spacing.lg,
    borderRadius: radii.lg,
    backgroundColor: '#fff5f4',
    borderWidth: 1,
    borderColor: '#f3d6d3',
    gap: spacing.sm,
    marginBottom: spacing.md,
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
  preferencesBtn: {
    alignItems: 'center',
    paddingVertical: 12,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainer,
    marginBottom: spacing.sm,
  },
  preferencesText: {
    ...type.labelMd,
    fontSize: 11.5,
    color: colors.onSurface,
  },
  logoutBtn: {
    alignItems: 'center',
    paddingVertical: 12,
    borderRadius: radii.pill,
    backgroundColor: '#fff1f0',
    borderWidth: 1,
    borderColor: '#f6d5d2',
    marginTop: spacing.xs,
  },
  logoutText: {
    ...type.labelMd,
    fontSize: 11,
    color: '#ba1a1a',
  },
  pressed: {
    opacity: 0.7,
  },
  bottomWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.sm,
  },
});
