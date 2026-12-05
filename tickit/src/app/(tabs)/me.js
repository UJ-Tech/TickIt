import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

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
  tasksForOrdinal,
  weekDaysFor,
} from '../../data/tasks';
import { hydrateTasks, useTasks } from '../../store/tasks';
import { signOut, useSession } from '../../store/session';
import { selectWorkspace, useWorkspace } from '../../store/workspace';
import { colors, radii, shadows, spacing, type } from '../../theme/tokens';

const MAX_BAR_MINUTES = 300;
const TRAY_IDS = ['recipe-trigger', 'client-signoff'];

const GOVERNANCE_ROWS = [
  {
    key: 'offline',
    title: 'Offline Sync & Local Storage',
    meta: 'Local-first cache • encrypted at rest',
    glyph: '▤',
  },
  {
    key: 'privacy',
    title: 'Privacy & Zero-Knowledge Vault',
    meta: 'End-to-end encrypted notes & sessions',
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
  const workspace = useWorkspace();
  const { tasks } = useTasks();
  const [activeChip, setActiveChip] = useState(null);
  const [signingOut, setSigningOut] = useState(false);

  const user = session.user;
  const displayName = session.demo
    ? 'Sarah Jenkins'
    : user?.user_metadata?.full_name ||
      user?.email?.split('@')[0] ||
      'Sarah Jenkins';
  const role =
    user?.user_metadata?.title || 'Staff Product Designer • Systems';
  const initial = displayName.charAt(0).toUpperCase();

  const week = weekDaysFor(TODAY_ORDINAL);
  const dayStats = week.map((day) => {
    const minutes = tasksForOrdinal(tasks, day.ordinal, {
      includeBreaks: false,
    }).reduce((sum, task) => sum + (task.deepMinutes || 0), 0);

    return { ...day, minutes };
  });

  const weekMinutes = dayStats.reduce((sum, day) => sum + day.minutes, 0);
  const dailyAverage = Math.round(weekMinutes / 7);

  const todayTasks = tasksForOrdinal(tasks, TODAY_ORDINAL, {
    includeBreaks: false,
  });
  const focusBlocks = todayTasks.filter((task) => task.kind === 'focus');
  const focusDone = focusBlocks.filter((task) =>
    isDoneStatus(task.status),
  ).length;
  const trayCleared = TRAY_IDS.every((id) => {
    const task = tasks.find((item) => item.id === id);
    return !task || isDoneStatus(task.status);
  });

  const goals = [
    {
      key: 'focus',
      title: 'Complete 3 focus blocks',
      meta: `${focusDone} completed • ${focusBlocks.length} planned`,
      done: focusDone >= 3,
      progress: `${Math.min(100, Math.round((focusDone / 3) * 100))}%`,
    },
    {
      key: 'tray',
      title: 'Clear incoming tray before noon',
      meta: trayCleared ? 'All notes triaged' : 'Decisions still waiting',
      done: trayCleared,
    },
    {
      key: 'overdue',
      title: 'Zero overdue items',
      meta: 'Resolved at 11:20 AM',
      done: true,
    },
  ];
  const goalsDone = goals.filter((goal) => goal.done).length;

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
            <Text style={styles.profileRole} numberOfLines={1}>
              {role}
            </Text>
          </View>
        </View>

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
              <Text style={styles.momentumValue}>14 Days</Text>
            </View>

            <View style={styles.unbrokenPill}>
              <Text style={styles.unbrokenText}>Unbroken</Text>
            </View>

            <View style={styles.peakWrap}>
              <Text style={styles.momentumKicker}>PEAK{'\n'}WINDOW</Text>
              <Text style={styles.peakValue}>09:30 AM</Text>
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

        <View style={styles.telemetryCard}>
          <View style={styles.telemetryHeader}>
            <View>
              <Text style={styles.telemetryKicker}>WEEKLY TELEMETRY</Text>
              <Text style={styles.telemetryValue}>
                {formatDeepMinutes(dailyAverage)}{' '}
                <Text style={styles.telemetryValueMuted}>/ day avg</Text>
              </Text>
            </View>
            <View style={styles.deltaPill}>
              <Text style={styles.deltaText}>↗ +18% vs last wk</Text>
            </View>
          </View>

          <View style={styles.telemetryBars}>
            {dayStats.map((day) => {
              const isToday = day.ordinal === TODAY_ORDINAL;
              const height =
                16 + Math.min(1, day.minutes / MAX_BAR_MINUTES) * 70;

              return (
                <View key={day.key} style={styles.telemetryCol}>
                  <Text style={styles.telemetryMinutes}>
                    {day.minutes ? formatDeepMinutes(day.minutes) : '0'}
                  </Text>
                  <View
                    style={[
                      styles.telemetryBar,
                      { height },
                      isToday && styles.telemetryBarToday,
                    ]}
                  />
                  <Text style={styles.telemetryDay}>
                    {['M', 'T', 'W', 'T', 'F', 'S', 'S'][day.weekdayIndex === 0 ? 6 : day.weekdayIndex - 1]}
                  </Text>
                </View>
              );
            })}
          </View>

          <View style={styles.telemetryFooter}>
            <View style={styles.precisionDot} />
            <Text style={styles.precisionText}>92% Precision Tracking</Text>
          </View>
          <View style={styles.biometricPill}>
            <Text style={styles.biometricText}>Biometric Sync Optimal</Text>
          </View>
        </View>

        <Text style={styles.governanceTitle}>Governance &amp; Data</Text>

        <View style={styles.governanceList}>
          {GOVERNANCE_ROWS.map((row) => (
            <Pressable
              key={row.key}
              accessibilityRole="button"
              accessibilityLabel={row.title}
              onPress={() => router.push('/settings')}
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
  },
  logoutText: {
    ...type.labelMd,
    fontSize: 11,
    color: colors.secondary,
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
