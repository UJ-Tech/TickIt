import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  ArrowRightGlyph,
  BoltGlyph,
  CalendarIcon,
  CheckGlyph,
  ChevronGlyph,
  DateCarousel,
  MoonGlyph,
  ScreenFade,
  SearchSheet,
  SwipeableRow,
  SyncPill,
  VideoGlyph,
  WarmBottomBar,
  WarmHeader,
} from '../../components/warm';
import {
  formatDeepMinutes,
  isDoneStatus,
  isOnTrackStatus,
  ordinalToDateInfo,
  TODAY_ORDINAL,
  tasksForOrdinal,
  WEEKDAY_LONG,
} from '../../data/tasks';
import { hydrateMembers, useMembers } from '../../store/members';
import {
  approveTask,
  hydrateTasks,
  retrySync,
  toggleDone,
  useTasks,
} from '../../store/tasks';
import { useWorkspace } from '../../store/workspace';
import { withAssigneeInitials } from '../../utils/assignees';
import { useAccent } from '../../theme/accent';
import { colors, radii, shadows, spacing, type } from '../../theme/tokens';

export default function TodayScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const { tasks: storedTasks, syncState, pending } = useTasks();
  const { id: workspaceId, name: workspaceName } = useWorkspace();
  const accent = useAccent();
  const membersState = useMembers();
  const [activeOrdinal, setActiveOrdinal] = useState(TODAY_ORDINAL);
  const [wontFitOpen, setWontFitOpen] = useState(true);
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    hydrateTasks();
  }, []);

  useEffect(() => {
    if (workspaceId) hydrateMembers(workspaceId);
  }, [workspaceId]);

  // Cards render an avatar stack from `people`; fill that in from the real
  // assignee so a shared workspace shows who owns each task.
  const tasks = useMemo(
    () => withAssigneeInitials(storedTasks, membersState.members),
    [storedTasks, membersState.members],
  );

  const activeInfo = ordinalToDateInfo(activeOrdinal);
  const dayTasks = tasksForOrdinal(tasks, activeOrdinal, {
    includeBreaks: false,
  });

  // Real carry-over list: anything still open on an earlier day. This replaced
  // a hardcoded "2 items gently moved to tomorrow" card.
  const carriedOver = tasks
    .filter(
      (task) =>
        task.ordinal != null &&
        task.ordinal < TODAY_ORDINAL &&
        !isDoneStatus(task.status),
    )
    .sort((a, b) => a.ordinal - b.ordinal)
    .slice(0, 5);

  const completed = dayTasks.filter((task) =>
    isOnTrackStatus(task.status),
  ).length;
  const urgent = dayTasks.filter((task) => task.priority === 'urgent').length;
  const deepMinutes = dayTasks.reduce(
    (sum, task) => sum + (task.deepMinutes || 0),
    0,
  );
  const percent = dayTasks.length
    ? Math.round((completed / dayTasks.length) * 100)
    : 0;

  const stats = [
    {
      key: 'priority',
      value: `${urgent} Urgent`,
      label: 'Priority',
      glyph: '!',
      glyphColor: accent.on,
      glyphBg: accent.soft,
    },
    {
      key: 'deep',
      value: formatDeepMinutes(deepMinutes),
      label: 'Deep Work',
      glyph: '◔',
      glyphColor: accent.deep,
      glyphBg: accent.soft,
    },
    {
      key: 'done',
      value: `${percent}%`,
      label: 'On Track',
      glyph: '✓',
      glyphColor: colors.emerald,
      glyphBg: colors.emeraldSoft,
      progress: `${percent}%`,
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
          workspace={workspaceName}
          onSearch={() => setSearchOpen(true)}
        />

        <View style={styles.hero}>
          <View style={[styles.monthPill, { backgroundColor: accent.soft }]}>
            <CalendarIcon color={accent.container} size={13} />
            <Text style={[styles.monthText, { color: accent.deep }]}>
              {activeInfo.monthLabel}
            </Text>
          </View>

          <View style={styles.carousel}>
            <DateCarousel
              activeKey={activeInfo.key}
              onSelect={(info) => setActiveOrdinal(info.ordinal)}
            />
          </View>

          {syncState === 'offline' ? (
            <View style={styles.syncRow}>
              <SyncPill state={syncState} onRetry={retrySync} />
            </View>
          ) : null}
        </View>

        <View style={styles.statsRow}>
          {stats.map((stat) => (
            <View key={stat.key} style={styles.statCard}>
              <View style={styles.statTop}>
                <View
                  style={[
                    styles.statGlyphWrap,
                    { backgroundColor: stat.glyphBg },
                  ]}
                >
                  <Text
                    style={[
                      styles.statGlyph,
                      { color: stat.glyphColor },
                    ]}
                  >
                    {stat.glyph}
                  </Text>
                </View>
                {stat.progress ? (
                  <Text style={[styles.statPercent, { color: accent.deep }]}>
                    {stat.progress}
                  </Text>
                ) : null}
              </View>

              <Text style={styles.statValue}>{stat.value}</Text>
              <Text style={styles.statLabel}>{stat.label}</Text>

              {stat.progress ? (
                <View style={styles.progressTrack}>
                  <View
                    style={[
                      styles.progressFill,
                      { width: stat.progress, backgroundColor: accent.container },
                    ]}
                  />
                </View>
              ) : null}
            </View>
          ))}
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Today’s Timeline</Text>
            <View style={styles.gestureLegend}>
              <Text style={styles.gestureText}>← Approve</Text>
              <Text style={styles.gestureDot}>·</Text>
              <Text style={styles.gestureText}>Edit →</Text>
            </View>
          </View>

          {dayTasks.length === 0 ? (
            <EmptyDay
              dayLabel={`${WEEKDAY_LONG[activeInfo.weekdayIndex]} ${activeInfo.day}`}
              onAdd={() => router.push('/quick-add')}
            />
          ) : (
            <View style={styles.taskStack}>
              {dayTasks.map((task) => (
                <SwipeableRow
                  key={task.id}
                  onApprove={() => approveTask(task.id)}
                  onEdit={() =>
                    router.push({
                      pathname: '/task-edit',
                      params: { id: task.id },
                    })
                  }
                >
                  <TodayTaskCard
                    task={task}
                    saving={Boolean(pending[task.id])}
                    onToggleDone={toggleDone}
                  />
                </SwipeableRow>
              ))}
            </View>
          )}
        </View>

        {carriedOver.length > 0 ? (
          <WontFitCard
            open={wontFitOpen}
            onToggle={() => setWontFitOpen((prev) => !prev)}
            items={carriedOver}
          />
        ) : null}
      </ScrollView>

      <View
        style={[
          styles.bottomWrap,
          { paddingBottom: Math.max(insets.bottom, 12) },
        ]}
        pointerEvents="box-none"
      >
        <WarmBottomBar active="Today" />
      </View>

      <SearchSheet
        visible={searchOpen}
        onClose={() => setSearchOpen(false)}
        tasks={tasks}
      />
    </ScreenFade>
  );
}

function TodayTaskCard({ task, saving, onToggleDone }) {
  const router = useRouter();
  const accent = useAccent();
  const palette = PALETTES[task.variant] || PALETTES.light;
  const onPrimary = task.variant === 'primary';

  const done = isDoneStatus(task.status);
  const approved = task.status === 'approved';
  const isMeeting = task.kind === 'meeting';
  const isFocus = task.kind === 'focus';

  const statusLabel = approved
    ? 'Approved'
    : done
      ? 'Done'
      : task.status === 'joined'
        ? 'Joined'
        : task.status === 'ready'
          ? 'Ready'
          : task.status === 'draft'
            ? 'Draft'
            : null;

  const statusTone =
    done || task.status === 'ready'
      ? 'success'
      : task.status === 'draft'
        ? 'muted'
        : 'onCard';

  const openTask = () =>
    router.push({ pathname: '/task-focus', params: { id: task.id } });

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={task.title}
      onPress={openTask}
      style={({ pressed }) => [
        styles.taskCard,
        palette.card,
        onPrimary && { backgroundColor: accent.soft },
        pressed && styles.cardPressed,
      ]}
    >
      <View style={styles.taskTopRow}>
        <View style={styles.taskMetaGroup}>
          <View style={[styles.timePill, palette.timePill]}>
            <Text style={[styles.timePillText, palette.timeText]}>
              {task.startLabel}
            </Text>
          </View>

          {task.badge ? (
            <View style={styles.focusBadge}>
              <Text style={styles.focusBadgeText}>{task.badge}</Text>
            </View>
          ) : null}

          {task.meta ? (
            <Text style={[styles.taskMeta, palette.meta]} numberOfLines={1}>
              {task.meta}
            </Text>
          ) : null}
        </View>

        {statusLabel ? (
          <View
            style={[
              styles.statusPill,
              statusTone === 'success'
                ? styles.statusSuccess
                : statusTone === 'muted'
                  ? styles.statusMuted
                  : palette.status,
            ]}
          >
            <Text
              style={[
                styles.statusText,
                statusTone === 'success'
                  ? styles.statusTextSuccess
                  : statusTone === 'muted'
                    ? styles.statusTextMuted
                    : palette.statusText,
              ]}
            >
              {statusLabel}
            </Text>
          </View>
        ) : (
          <View
            style={[
              styles.iconBubble,
              isMeeting && styles.iconBubbleOnTertiary,
              isFocus && styles.iconBubbleOnPrimary,
            ]}
          >
            {isMeeting ? (
              <VideoGlyph color={colors.onTertiaryFixed} size={12} />
            ) : (
              <BoltGlyph color={colors.onPrimaryFixed} size={14} />
            )}
          </View>
        )}
      </View>

      <Text
        style={[
          styles.taskTitle,
          palette.title,
          onPrimary && { color: accent.deep },
          done && styles.taskDone,
        ]}
        numberOfLines={2}
      >
        {task.title}
      </Text>
      <Text
        style={[
          styles.taskDescription,
          palette.description,
          onPrimary && { color: accent.deep },
        ]}
        numberOfLines={2}
      >
        {task.description}
      </Text>

      <View style={[styles.taskFooter, palette.footer]}>
        <View style={styles.footerLeft}>
          {task.people ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                task.peopleLabel
                  ? `Assigned to ${task.peopleLabel}. Open collaborators.`
                  : 'Open collaborators'
              }
              onPress={(event) => {
                event?.stopPropagation?.();
                router.push({
                  pathname: '/task-focus',
                  params: { id: task.id },
                });
              }}
              style={({ pressed }) => pressed && { opacity: 0.7 }}
            >
              <AvatarStack
                people={task.people}
                extra={task.extraPeople}
                label={task.peopleLabel}
                tone={task.variant}
              />
            </Pressable>
          ) : (
            <Text style={[styles.footerLabel, palette.footerLabel]}>
              {task.footer || task.workspace}
            </Text>
          )}
        </View>

        <View style={styles.footerRight}>
          {isMeeting ? (
            <ArrowRightGlyph color={colors.onTertiary} size={16} />
          ) : (
            <DoneButton
              saving={saving}
              done={done}
              approved={approved}
              onPress={(event) => {
                event?.stopPropagation?.();
                onToggleDone(task.id);
              }}
            />
          )}

          {!isMeeting && !isFocus ? (
            <ArrowRightGlyph color={colors.secondary} size={16} />
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}

function DoneButton({ saving, done, approved, onPress }) {
  const accent = useAccent();

  if (saving) {
    return (
      <View style={[styles.doneBtn, { backgroundColor: accent.soft }]}>
        <ActivityIndicator size="small" color={accent.container} />
        <Text style={[styles.doneBtnText, { color: accent.deep }]}>
          Saving
        </Text>
      </View>
    );
  }

  if (done) {
    return (
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: true }}
        accessibilityLabel="Mark as not done"
        onPress={onPress}
        style={({ pressed }) => [
          styles.doneBtn,
          styles.doneBtnDone,
          pressed && styles.doneBtnPressed,
        ]}
      >
        <CheckGlyph color={colors.emerald} size={12} />
        <Text style={[styles.doneBtnText, styles.doneBtnTextDone]}>
          {approved ? 'Approved' : 'Done'}
        </Text>
      </Pressable>
    );
  }

  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: false }}
      accessibilityLabel="Mark done"
      onPress={onPress}
      style={({ pressed }) => [
        styles.doneBtn,
        { backgroundColor: accent.soft },
        pressed && styles.doneBtnPressed,
      ]}
    >
      <Text style={[styles.doneBtnText, { color: accent.deep }]}>
        Mark Done
      </Text>
      <CheckGlyph color={accent.deep} size={12} />
    </Pressable>
  );
}

function AvatarStack({ people, extra, tone, label }) {
  const ring = tone === 'tertiary' ? colors.tertiary : colors.primaryContainer;
  const tints = ['#f9c98a', '#a7e8cc', '#cdbff5', '#ffd6a5'];

  return (
    <View
      accessible={Boolean(label)}
      accessibilityLabel={label ? `Assigned to ${label}` : undefined}
      style={styles.avatarStack}
    >
      {people.map((person, index) => (
        <View
          key={`${person}-${index}`}
          style={[
            styles.stackAvatar,
            index > 0 && styles.stackAvatarOverlap,
            { backgroundColor: tints[index % tints.length], borderColor: ring },
          ]}
        >
          <Text style={styles.stackAvatarText}>{person}</Text>
        </View>
      ))}
      {extra ? (
        <View
          style={[
            styles.stackAvatar,
            styles.stackAvatarOverlap,
            styles.stackAvatarExtra,
            { borderColor: ring },
          ]}
        >
          <Text style={styles.stackAvatarExtraText}>{`+${extra}`}</Text>
        </View>
      ) : null}
    </View>
  );
}

function EmptyDay({ dayLabel, onAdd }) {
  const accent = useAccent();

  return (
    <View style={styles.emptyDay}>
      <View style={[styles.emptyIcon, { backgroundColor: accent.soft }]}>
        <MoonGlyph color={accent.deep} size={18} />
      </View>
      <Text style={styles.emptyTitle}>Nothing planned for {dayLabel}</Text>
      <Text style={styles.emptySub}>
        Keep the space open, or add one small thing.
      </Text>
      <Pressable
        accessibilityRole="button"
        onPress={onAdd}
        style={({ pressed }) => [
          styles.emptyBtn,
          { backgroundColor: accent.container },
          pressed && styles.pressed,
        ]}
      >
        <Text style={[styles.emptyBtnText, { color: accent.on }]}>
          Quick add
        </Text>
      </Pressable>
    </View>
  );
}

function WontFitCard({ open, onToggle, items = [] }) {
  const router = useRouter();

  if (items.length === 0) return null;

  return (
    <View style={styles.wontFit}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Carried over tasks"
        accessibilityState={{ expanded: open }}
        onPress={onToggle}
        style={({ pressed }) => [
          styles.wontFitHeader,
          pressed && styles.cardPressed,
        ]}
      >
        <View style={styles.wontFitTitleGroup}>
          <View style={styles.wontFitIcon}>
            <MoonGlyph size={15} />
          </View>
          <View style={styles.flex}>
            <Text style={styles.wontFitTitle}>Carried over</Text>
            <Text style={styles.wontFitSub}>
              {items.length} still open from earlier days
            </Text>
          </View>
        </View>

        <View style={styles.wontFitActions}>
          <View style={open && styles.chevronOpen}>
            <ChevronGlyph direction="down" color={colors.secondary} size={11} />
          </View>
        </View>
      </Pressable>

      {open ? (
        <View style={styles.wontFitBody}>
          {items.map((item) => {
            const info = ordinalToDateInfo(item.ordinal);
            return (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                accessibilityLabel={`Open carried over task ${item.title}`}
                onPress={() =>
                  router.push({
                    pathname: '/task-focus',
                    params: { id: item.id },
                  })
                }
                style={({ pressed }) => [
                  styles.wontFitRow,
                  pressed && styles.cardPressed,
                ]}
              >
                <View style={styles.wontFitRowLeft}>
                  <View style={styles.wontFitDot} />
                  <Text style={styles.wontFitRowText} numberOfLines={1}>
                    {item.title}
                  </Text>
                </View>
                <Text style={styles.wontFitWhen}>
                  {info.day} {info.monthShort}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}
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
  },
  flex: {
    flex: 1,
  },

  /* Hero */
  hero: {
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  monthPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(228,225,230,0.7)',
    marginBottom: 10,
  },
  monthText: {
    ...type.labelSm,
    color: colors.secondary,
    textTransform: 'uppercase',
  },
  syncRow: {
    alignItems: 'center',
    marginTop: spacing.md,
  },
  carousel: {
    width: '100%',
    marginTop: spacing.md,
  },

  /* Stats */
  statsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: spacing.xl,
  },
  statCard: {
    flex: 1,
    padding: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
    ...shadows.chip,
  },
  statTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
    minHeight: 22,
  },
  statGlyphWrap: {
    width: 22,
    height: 22,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statGlyph: {
    fontSize: 11,
    fontFamily: 'PlusJakartaSans_800ExtraBold',
  },
  statPercent: {
    fontSize: 9,
    fontFamily: 'PlusJakartaSans_700Bold',
    color: colors.secondary,
  },
  statValue: {
    fontSize: 18,
    lineHeight: 22,
    fontFamily: 'PlusJakartaSans_800ExtraBold',
    letterSpacing: -0.4,
    color: colors.onSurface,
  },
  statLabel: {
    marginTop: 2,
    fontSize: 9,
    fontFamily: 'PlusJakartaSans_700Bold',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: colors.secondary,
  },
  progressTrack: {
    height: 5,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainer,
    marginTop: 7,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: radii.pill,
    backgroundColor: colors.emerald,
  },

  /* Section */
  section: {
    marginBottom: spacing.xxl,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
    marginBottom: spacing.md,
    gap: spacing.sm,
  },
  sectionTitle: {
    ...type.headlineSm,
  },
  gestureLegend: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainer,
  },
  gestureText: {
    ...type.labelSm,
    fontSize: 9,
    letterSpacing: 0.2,
    color: colors.secondary,
  },
  gestureDot: {
    ...type.labelSm,
    fontSize: 9,
    color: colors.secondary,
  },
  taskStack: {
    gap: 14,
  },

  /* Task cards */
  taskCard: {
    borderRadius: radii.xl,
    padding: spacing.xl,
  },
  taskTertiary: {
    backgroundColor: colors.tertiary,
    ...shadows.card,
  },
  taskPrimary: {
    backgroundColor: colors.primaryContainer,
    ...shadows.card,
  },
  taskLight: {
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
    ...shadows.card,
  },
  cardPressed: {
    transform: [{ scale: 0.995 }],
    opacity: 0.96,
  },
  taskTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginBottom: 10,
  },
  taskMetaGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flex: 1,
  },
  timePill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: radii.pill,
  },
  timePillOnTertiary: {
    backgroundColor: colors.white20,
  },
  timePillOnPrimary: {
    backgroundColor: colors.inkOnAmberLine,
  },
  timePillLight: {
    backgroundColor: colors.secondaryContainer,
  },
  timePillText: {
    fontSize: 9.5,
    fontFamily: 'PlusJakartaSans_700Bold',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  focusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radii.pill,
    backgroundColor: colors.onPrimaryFixed,
  },
  focusBadgeText: {
    fontSize: 9,
    fontFamily: 'PlusJakartaSans_800ExtraBold',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    color: colors.primaryContainer,
  },
  taskMeta: {
    fontSize: 11,
    fontFamily: 'PlusJakartaSans_500Medium',
    flexShrink: 1,
  },
  statusPill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: radii.pill,
  },
  statusOnTertiary: {
    backgroundColor: colors.white20,
  },
  statusOnPrimary: {
    backgroundColor: colors.inkOnAmberLine,
  },
  statusSuccess: {
    backgroundColor: colors.emeraldSoft,
  },
  statusMuted: {
    backgroundColor: colors.surfaceContainer,
  },
  statusText: {
    fontSize: 9,
    fontFamily: 'PlusJakartaSans_700Bold',
    letterSpacing: 0.3,
    textTransform: 'uppercase',
  },
  statusTextOnTertiary: {
    color: colors.onTertiary,
  },
  statusTextOnPrimary: {
    color: colors.onPrimaryFixed,
  },
  statusTextSuccess: {
    color: colors.emerald,
  },
  statusTextMuted: {
    color: colors.onSecondaryContainer,
  },
  iconBubble: {
    width: 28,
    height: 28,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBubbleOnTertiary: {
    backgroundColor: colors.white15,
  },
  iconBubbleOnPrimary: {
    backgroundColor: colors.inkOnAmberFaint,
  },
  taskTitle: {
    ...type.headlineSm,
    lineHeight: 22,
  },
  taskTitleOnTertiary: {
    color: colors.onTertiary,
  },
  taskTitleOnPrimary: {
    color: colors.onPrimaryFixed,
  },
  taskTitleLight: {
    color: colors.onSurface,
    fontSize: 15,
  },
  taskDone: {
    textDecorationLine: 'line-through',
    opacity: 0.7,
  },
  taskDescription: {
    fontSize: 11.5,
    lineHeight: 16,
    marginTop: 4,
  },
  taskDescriptionLight: {
    color: colors.secondary,
  },
  textOnTertiary: {
    color: colors.onTertiary,
  },
  textOnTertiaryMuted: {
    color: colors.white80,
  },
  textOnPrimaryInk: {
    color: colors.onPrimaryFixed,
  },
  textOnPrimaryMuted: {
    color: colors.inkOnAmberMuted,
  },
  textLightMeta: {
    color: colors.secondary,
  },
  taskFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginTop: 14,
    paddingTop: 12,
  },
  footerOnTertiary: {
    borderTopWidth: 1,
    borderTopColor: colors.white15,
  },
  footerOnPrimary: {
    borderTopWidth: 1,
    borderTopColor: colors.inkOnAmberLine,
  },
  footerLight: {
    borderTopWidth: 1,
    borderTopColor: colors.surfaceContainer,
  },
  footerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 1,
  },
  footerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  footerLabel: {
    fontSize: 10.5,
    fontFamily: 'PlusJakartaSans_600SemiBold',
  },
  footerLabelOnTertiary: {
    color: colors.onTertiary,
  },
  footerLabelOnPrimary: {
    color: colors.onPrimaryFixed,
  },
  footerLabelLight: {
    color: colors.secondary,
  },
  avatarStack: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  stackAvatar: {
    width: 24,
    height: 24,
    borderRadius: radii.pill,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stackAvatarOverlap: {
    marginLeft: -7,
  },
  stackAvatarExtra: {
    backgroundColor: colors.white30,
  },
  stackAvatarText: {
    fontSize: 9,
    fontFamily: 'PlusJakartaSans_800ExtraBold',
    color: 'rgba(26,27,34,0.75)',
  },
  stackAvatarExtraText: {
    fontSize: 8.5,
    fontFamily: 'PlusJakartaSans_800ExtraBold',
    color: colors.onTertiary,
  },
  doneBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radii.pill,
    backgroundColor: colors.inkOnAmberFaint,
  },
  doneBtnSaving: {
    backgroundColor: colors.amberSoft,
  },
  doneBtnDone: {
    backgroundColor: colors.emeraldSoft,
  },
  doneBtnPressed: {
    transform: [{ scale: 0.96 }],
  },
  doneBtnText: {
    fontSize: 10,
    fontFamily: 'PlusJakartaSans_700Bold',
    color: colors.onPrimaryFixed,
  },
  doneBtnTextDone: {
    color: colors.emerald,
  },

  /* Empty day */
  emptyDay: {
    alignItems: 'center',
    paddingVertical: spacing.xxl,
    paddingHorizontal: spacing.xl,
    borderRadius: radii.xl,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
    ...shadows.card,
  },
  emptyIcon: {
    width: 44,
    height: 44,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainer,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  emptyTitle: {
    ...type.labelLg,
    textAlign: 'center',
  },
  emptySub: {
    ...type.bodySm,
    marginTop: 4,
    textAlign: 'center',
  },
  emptyBtn: {
    marginTop: spacing.lg,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radii.pill,
    backgroundColor: colors.primaryContainer,
  },
  emptyBtnText: {
    ...type.labelMd,
    color: colors.onPrimaryFixed,
  },
  pressed: {
    opacity: 0.7,
  },

  /* Won't fit */
  wontFit: {
    backgroundColor: colors.surfaceContainerLow,
    borderRadius: radii.xl,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
    padding: spacing.lg,
    ...shadows.card,
  },
  wontFitHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  wontFitTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    flex: 1,
  },
  wontFitIcon: {
    width: 36,
    height: 36,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wontFitTitle: {
    ...type.labelLg,
  },
  wontFitSub: {
    ...type.bodySm,
    marginTop: 1,
    fontSize: 11,
  },
  wontFitActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  protectedPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radii.pill,
    backgroundColor: colors.secondaryContainer,
  },
  protectedText: {
    fontSize: 9,
    fontFamily: 'PlusJakartaSans_700Bold',
    color: colors.onSecondaryContainer,
  },
  chevronOpen: {
    transform: [{ rotate: '180deg' }],
  },
  wontFitBody: {
    marginTop: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.surfaceContainer,
    gap: 9,
  },
  wontFitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 11,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceContainerLowest,
    ...shadows.chip,
  },
  wontFitRowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flex: 1,
  },
  wontFitDot: {
    width: 6,
    height: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.secondary,
  },
  wontFitRowText: {
    fontSize: 11.5,
    fontFamily: 'PlusJakartaSans_600SemiBold',
    color: colors.onSurface,
    flexShrink: 1,
  },
  wontFitWhen: {
    fontSize: 10,
    fontFamily: 'PlusJakartaSans_700Bold',
    color: colors.secondary,
    marginLeft: spacing.sm,
  },

  /* Floating dock */
  bottomWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.sm,
  },
});

const PALETTES = {
  tertiary: {
    card: styles.taskTertiary,
    timePill: styles.timePillOnTertiary,
    timeText: styles.textOnTertiary,
    meta: styles.textOnTertiaryMuted,
    title: styles.taskTitleOnTertiary,
    description: styles.textOnTertiaryMuted,
    footer: styles.footerOnTertiary,
    footerLabel: styles.footerLabelOnTertiary,
    status: styles.statusOnTertiary,
    statusText: styles.statusTextOnTertiary,
  },
  primary: {
    card: styles.taskPrimary,
    timePill: styles.timePillOnPrimary,
    timeText: styles.textOnPrimaryInk,
    meta: styles.textOnPrimaryMuted,
    title: styles.taskTitleOnPrimary,
    description: styles.textOnPrimaryMuted,
    footer: styles.footerOnPrimary,
    footerLabel: styles.footerLabelOnPrimary,
    status: styles.statusOnPrimary,
    statusText: styles.statusTextOnPrimary,
  },
  light: {
    card: styles.taskLight,
    timePill: styles.timePillLight,
    timeText: styles.textLightMeta,
    meta: styles.textLightMeta,
    title: styles.taskTitleLight,
    description: styles.taskDescriptionLight,
    footer: styles.footerLight,
    footerLabel: styles.footerLabelLight,
    status: styles.statusMuted,
    statusText: styles.statusTextMuted,
  },
};
