import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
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
  CheckGlyph,
  ChevronGlyph,
  DateCarousel,
  ScreenFade,
  SearchSheet,
  SwipeableRow,
  SyncPill,
  VideoGlyph,
  WarmBottomBar,
  WarmHeader,
} from '../components/warm';
import {
  formatDeepMinutes,
  isDoneStatus,
  MONTH_CELLS,
  ordinalToDateInfo,
  TODAY_ORDINAL,
  tasksForOrdinal,
  WEEKDAY_LONG,
  WEEKDAY_MIN,
  weekDaysFor,
} from '../data/tasks';
import {
  approveTask,
  hydrateTasks,
  retrySync,
  useTasks,
} from '../store/tasks';
import { colors, radii, shadows, spacing, type } from '../theme/tokens';

const VIEWS = ['Day', 'Week', 'Month'];

export default function TimelineScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const { tasks, syncState } = useTasks();
  const [view, setView] = useState('Day');
  const [activeOrdinal, setActiveOrdinal] = useState(TODAY_ORDINAL);
  const [focusRunning, setFocusRunning] = useState(true);
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    hydrateTasks();
  }, []);

  const activeInfo = ordinalToDateInfo(activeOrdinal);
  const dayTasks = tasksForOrdinal(tasks, activeOrdinal);
  const scheduled = dayTasks.filter((task) => task.kind !== 'wrap');
  const wrapTask = dayTasks.find((task) => task.kind === 'wrap');

  const openTask = (task) =>
    router.push({ pathname: '/task-focus', params: { id: task.id } });

  const selectDay = (info) => setActiveOrdinal(info.ordinal);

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
          workspace="Design Core"
          profileLabel="S"
          unread
          onSearch={() => setSearchOpen(true)}
        />

        <View style={styles.titleRow}>
          <Text style={styles.screenTitle}>Timeline</Text>
          <View style={styles.segmented}>
            {VIEWS.map((item) => {
              const isActive = item === view;
              return (
                <Pressable
                  key={item}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: isActive }}
                  onPress={() => setView(item)}
                  style={({ pressed }) => [
                    styles.segment,
                    isActive && styles.segmentActive,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text
                    style={[
                      styles.segmentText,
                      isActive && styles.segmentTextActive,
                    ]}
                  >
                    {item}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.carousel}>
          <DateCarousel
            activeKey={activeInfo.key}
            onSelect={selectDay}
          />
        </View>

        <View style={styles.statusRow}>
          <View style={styles.statusPill}>
            <View style={styles.statusDot} />
            <Text style={styles.statusText}>GMT-04 • Focus Mode On</Text>
          </View>
          <SyncPill state={syncState} onRetry={retrySync} />
        </View>

        {view === 'Day' ? (
          <DayView
            activeOrdinal={activeOrdinal}
            scheduled={scheduled}
            wrapTask={wrapTask}
            activeInfo={activeInfo}
            onOpenTask={openTask}
            onAdd={() => router.push('/quick-add')}
          />
        ) : null}

        {view === 'Week' ? (
          <WeekView
            activeOrdinal={activeOrdinal}
            tasks={tasks}
            onSelectDay={selectDay}
            onOpenTask={openTask}
          />
        ) : null}

        {view === 'Month' ? (
          <MonthView
            activeOrdinal={activeOrdinal}
            tasks={tasks}
            onSelectDay={selectDay}
            onOpenTask={openTask}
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
        <WarmBottomBar
          active="Timeline"
          running={focusRunning}
          onToggle={() => setFocusRunning((prev) => !prev)}
        />
      </View>

      <SearchSheet
        visible={searchOpen}
        onClose={() => setSearchOpen(false)}
        tasks={tasks}
      />
    </ScreenFade>
  );
}

/* ------------------------------------------------------------------ Day */

function DayView({
  activeOrdinal,
  scheduled,
  wrapTask,
  activeInfo,
  onOpenTask,
  onAdd,
}) {
  return (
    <View style={styles.schedule}>
      {scheduled.length === 0 ? (
        <View style={styles.emptySchedule}>
          <Text style={styles.emptyTitle}>
            Nothing scheduled for {WEEKDAY_LONG[activeInfo.weekdayIndex]}{' '}
            {activeInfo.day}
          </Text>
          <Text style={styles.emptySub}>
            Keep the space open, or plan one small block.
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={onAdd}
            style={({ pressed }) => [
              styles.emptyBtn,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.emptyBtnText}>Quick add</Text>
          </Pressable>
        </View>
      ) : (
        scheduled.map((task) => {
          const isNow =
            activeOrdinal === TODAY_ORDINAL && task.kind === 'focus';

          return (
            <ScheduleRow
              key={task.id}
              time={task.startLabel}
              current={isNow}
            >
              {isNow ? <NowMarker /> : null}
              <SwipeableRow
                onApprove={() => approveTask(task.id)}
                onEdit={() => onOpenTask(task)}
              >
                <DayBlock task={task} onOpen={() => onOpenTask(task)} />
              </SwipeableRow>
            </ScheduleRow>
          );
        })
      )}

      {wrapTask ? (
        <ScheduleRow time={wrapTask.startLabel}>
          <InlineAxis label="Wrap up" />
        </ScheduleRow>
      ) : null}
    </View>
  );
}

function ScheduleRow({ time, current, children }) {
  return (
    <View style={styles.scheduleRow}>
      <View style={styles.timeGutter}>
        <Text style={[styles.timeLabel, current && styles.timeLabelCurrent]}>
          {time}
        </Text>
        {current ? (
          <View style={styles.nowPill}>
            <Text style={styles.nowPillText}>Now</Text>
          </View>
        ) : null}
      </View>
      <View style={styles.blockArea}>{children}</View>
    </View>
  );
}

function NowMarker() {
  return (
    <View style={styles.nowLine}>
      <View style={styles.nowLineDot} />
      <View style={styles.nowLineBar} />
    </View>
  );
}

function InlineAxis({ label }) {
  return (
    <View style={styles.inlineAxis}>
      <View style={styles.axisLine} />
      <Text style={styles.axisLabel}>{label}</Text>
    </View>
  );
}

function DayBlock({ task, onOpen }) {
  if (task.kind === 'meeting') {
    return <MeetingBlock task={task} onOpen={onOpen} />;
  }
  if (task.kind === 'focus') {
    return <UrgentBlock task={task} onOpen={onOpen} />;
  }
  if (task.kind === 'break') {
    return <BreakBlock task={task} onOpen={onOpen} />;
  }
  return <SimpleBlock task={task} onOpen={onOpen} />;
}

function statusLabelFor(task) {
  if (task.status === 'approved') {
    return { label: 'Approved', tone: 'success' };
  }
  if (task.status === 'done') return { label: 'Done', tone: 'success' };
  if (task.status === 'ready') return { label: 'Ready', tone: 'success' };
  if (task.status === 'draft') return { label: 'Draft', tone: 'muted' };
  if (task.status === 'joined') return { label: 'Joined', tone: 'success' };
  return null;
}

function MeetingBlock({ task, onOpen }) {
  const meta = statusLabelFor(task);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={task.title}
      onPress={onOpen}
      style={({ pressed }) => [
        styles.block,
        styles.meetingBlock,
        pressed && styles.blockPressed,
      ]}
    >
      <View style={styles.blockTopRow}>
        <View style={styles.meetingPill}>
          <VideoGlyph color={colors.onTertiaryFixed} size={11} />
          <Text style={styles.meetingPillText}>{task.meta}</Text>
        </View>
        <View style={styles.joinedPill}>
          <Text style={styles.joinedPillText}>{meta?.label || 'Joined'}</Text>
        </View>
      </View>

      <Text style={styles.meetingTitle}>{task.title}</Text>
      <Text style={styles.meetingTime}>
        {task.startLabel} – {task.endLabel}
      </Text>

      <View style={styles.blockFooter}>
        {task.people ? (
          <AvatarStack
            people={task.people}
            extra={task.extraPeople}
            ring={colors.onTertiaryFixed}
          />
        ) : (
          <SyncDot label="Google Meet" />
        )}
        <ArrowRightGlyph color={colors.onTertiaryFixed} size={16} />
      </View>
    </Pressable>
  );
}

function UrgentBlock({ task, onOpen }) {
  const done = isDoneStatus(task.status);
  const meta = statusLabelFor(task);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={task.title}
      onPress={onOpen}
      style={({ pressed }) => [
        styles.block,
        styles.urgentBlock,
        pressed && styles.blockPressed,
      ]}
    >
      <View style={styles.blockTopRow}>
        <View style={styles.urgentPill}>
          <View style={styles.urgentDot} />
          <Text style={styles.urgentPillText}>
            {done ? 'FOCUS COMPLETE' : 'URGENT FOCUS'}
          </Text>
        </View>
        <Text style={styles.urgentAlloc}>
          {meta ? meta.label : task.meta}
        </Text>
      </View>

      <Text style={[styles.urgentTitle, done && styles.doneText]}>
        {task.title}
      </Text>
      <Text style={styles.urgentTime}>
        {task.startLabel} – {task.endLabel} • Deep Work
      </Text>

      <View style={styles.blockFooter}>
        <View style={styles.urgentMeta}>
          <BoltGlyph color={colors.onPrimaryFixed} size={14} />
          <Text style={styles.urgentMetaText}>
            {done ? 'Completed this block' : 'Active Pomodoro Session'}
          </Text>
        </View>
        <View style={styles.playCircle}>
          <Text style={styles.playGlyph}>{done ? '✓' : '▶'}</Text>
        </View>
      </View>
    </Pressable>
  );
}

function BreakBlock({ task, onOpen }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={task.title}
      onPress={onOpen}
      style={({ pressed }) => [
        styles.block,
        styles.breakBlock,
        pressed && styles.blockPressed,
      ]}
    >
      <View style={styles.breakIcon}>
        <Text style={styles.breakGlyph}>{'☕'}</Text>
      </View>
      <View style={styles.flex}>
        <Text style={styles.breakTitle}>{task.title}</Text>
        <Text style={styles.breakSub}>
          {task.startLabel} • {task.meta}
        </Text>
      </View>
      <View style={styles.breakPill}>
        <Text style={styles.breakPillText}>Break</Text>
      </View>
    </Pressable>
  );
}

function SimpleBlock({ task, onOpen }) {
  const meta = statusLabelFor(task);
  const done = isDoneStatus(task.status);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={task.title}
      onPress={onOpen}
      style={({ pressed }) => [
        styles.block,
        styles.simpleBlock,
        pressed && styles.blockPressed,
      ]}
    >
      <View style={styles.blockTopRow}>
        <Text style={styles.simpleMeta} numberOfLines={1}>
          {task.meta}
        </Text>
        {meta ? (
          <View
            style={[
              styles.simpleStatus,
              meta.tone === 'success' ? styles.readyPill : styles.draftPill,
            ]}
          >
            <Text
              style={[
                styles.simpleStatusText,
                meta.tone === 'success' ? styles.readyText : styles.draftText,
              ]}
            >
              {meta.label}
            </Text>
          </View>
        ) : null}
      </View>

      <View style={styles.simpleTitleRow}>
        <Text
          style={[styles.simpleTitle, done && styles.doneText]}
          numberOfLines={2}
        >
          {task.title}
        </Text>
        <ChevronGlyph direction="right" color={colors.secondary} size={14} />
      </View>
    </Pressable>
  );
}

/* ----------------------------------------------------------------- Week */

function WeekView({ activeOrdinal, tasks, onSelectDay, onOpenTask }) {
  const week = weekDaysFor(activeOrdinal);
  const weekTasks = tasks.filter((task) =>
    week.some((day) => day.ordinal === task.ordinal && task.kind !== 'wrap'),
  );
  const focusMinutes = weekTasks.reduce(
    (sum, task) => sum + (task.deepMinutes || 0),
    0,
  );
  const first = week[0];
  const last = week[6];

  return (
    <View style={styles.weekWrap}>
      <View style={styles.weekSummary}>
        <View>
          <Text style={styles.weekSummaryTitle}>
            {first.monthShort} {first.day} – {last.monthShort} {last.day}
          </Text>
          <Text style={styles.weekSummarySub}>Week overview</Text>
        </View>
        <View style={styles.weekStats}>
          <View style={styles.weekStat}>
            <Text style={styles.weekStatValue}>{weekTasks.length}</Text>
            <Text style={styles.weekStatLabel}>Blocks</Text>
          </View>
          <View style={styles.weekStatDivider} />
          <View style={styles.weekStat}>
            <Text style={styles.weekStatValue}>
              {formatDeepMinutes(focusMinutes)}
            </Text>
            <Text style={styles.weekStatLabel}>Focus</Text>
          </View>
        </View>
      </View>

      {week.map((day) => {
        const dayTasks = tasksForOrdinal(tasks, day.ordinal).filter(
          (task) => task.kind !== 'wrap',
        );
        const isActive = day.ordinal === activeOrdinal;
        const isToday = day.ordinal === TODAY_ORDINAL;

        return (
          <View
            key={day.key}
            style={[styles.weekDay, isActive && styles.weekDayActive]}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: isActive }}
              onPress={() => onSelectDay(day)}
              style={({ pressed }) => [
                styles.weekDayHeader,
                pressed && styles.pressed,
              ]}
            >
              <View
                style={[
                  styles.weekDayBadge,
                  isActive && styles.weekDayBadgeActive,
                  !isActive && isToday && styles.weekDayBadgeToday,
                ]}
              >
                <Text
                  style={[
                    styles.weekDayBadgeText,
                    isActive && styles.weekDayBadgeTextActive,
                  ]}
                >
                  {day.day}
                </Text>
              </View>
              <View style={styles.flex}>
                <Text style={styles.weekDayName}>
                  {WEEKDAY_LONG[day.weekdayIndex]}
                </Text>
                <Text style={styles.weekDayMeta}>
                  {dayTasks.length
                    ? `${dayTasks.length} block${dayTasks.length === 1 ? '' : 's'}`
                    : 'Free'}
                </Text>
              </View>
              {isToday ? (
                <View style={styles.todayPill}>
                  <Text style={styles.todayPillText}>Today</Text>
                </View>
              ) : null}
              <ChevronGlyph
                direction={isActive ? 'down' : 'right'}
                color={colors.secondary}
                size={12}
              />
            </Pressable>

            {isActive && dayTasks.length ? (
              <View style={styles.weekDayBody}>
                {dayTasks.map((task) => (
                  <CompactTaskRow
                    key={task.id}
                    task={task}
                    onPress={() => onOpenTask(task)}
                  />
                ))}
              </View>
            ) : null}

            {isActive && !dayTasks.length ? (
              <Text style={styles.weekDayEmpty}>
                Nothing planned. Keep it open.
              </Text>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

/* ---------------------------------------------------------------- Month */

function MonthView({ activeOrdinal, tasks, onSelectDay, onOpenTask }) {
  const selectedInfo = ordinalToDateInfo(activeOrdinal);
  const selectedTasks = tasksForOrdinal(tasks, activeOrdinal).filter(
    (task) => task.kind !== 'wrap',
  );

  return (
    <View style={styles.monthWrap}>
      <View style={styles.monthHeader}>
        <View>
          <Text style={styles.monthTitle}>{selectedInfo.monthLabel}</Text>
          <Text style={styles.monthSub}>Tap a day to see the plan</Text>
        </View>
        <View style={styles.monthLegend}>
          <View style={styles.monthLegendDot} />
          <Text style={styles.monthLegendText}>tasks</Text>
        </View>
      </View>

      <View style={styles.weekdayRow}>
        {WEEKDAY_MIN.map((label, index) => (
          <Text key={`${label}-${index}`} style={styles.weekdayCell}>
            {label}
          </Text>
        ))}
      </View>

      <View style={styles.monthGrid}>
        {MONTH_CELLS.map((cell) => {
          if (cell.blank) {
            return <View key={cell.key} style={styles.monthCell} />;
          }

          const count = tasks.filter(
            (task) => task.ordinal === cell.ordinal && task.kind !== 'wrap',
          ).length;
          const isActive = cell.ordinal === activeOrdinal;
          const isToday = cell.ordinal === TODAY_ORDINAL;

          return (
            <Pressable
              key={cell.key}
              accessibilityRole="button"
              accessibilityLabel={`${WEEKDAY_LONG[cell.weekdayIndex]} ${cell.day}`}
              accessibilityState={{ selected: isActive }}
              onPress={() => onSelectDay(cell)}
              style={({ pressed }) => [
                styles.monthCell,
                pressed && styles.pressed,
              ]}
            >
              <View
                style={[
                  styles.monthDay,
                  isActive && styles.monthDayActive,
                  !isActive && isToday && styles.monthDayToday,
                ]}
              >
                <Text
                  style={[
                    styles.monthDayText,
                    isActive && styles.monthDayTextActive,
                    !isActive && isToday && styles.monthDayTextToday,
                  ]}
                >
                  {cell.day}
                </Text>
              </View>
              <View style={styles.dotsRow}>
                {Array.from({ length: Math.min(count, 3) }).map((_, index) => (
                  <View
                    key={index}
                    style={[
                      styles.monthDot,
                      isActive && styles.monthDotActive,
                    ]}
                  />
                ))}
              </View>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.monthAgendaHeader}>
        <Text style={styles.monthAgendaTitle}>
          {WEEKDAY_LONG[selectedInfo.weekdayIndex]} {selectedInfo.day}
        </Text>
        <Text style={styles.monthAgendaMeta}>
          {selectedTasks.length} block{selectedTasks.length === 1 ? '' : 's'}
        </Text>
      </View>

      {selectedTasks.length ? (
        selectedTasks.map((task) => (
          <CompactTaskRow
            key={task.id}
            task={task}
            onPress={() => onOpenTask(task)}
          />
        ))
      ) : (
        <Text style={styles.monthEmpty}>
          Nothing scheduled. Tap another day or add a task.
        </Text>
      )}
    </View>
  );
}

/* ------------------------------------------------------------- Shared rows */

function CompactTaskRow({ task, onPress }) {
  const meta = statusLabelFor(task);
  const dotColor =
    task.kind === 'meeting'
      ? colors.tertiary
      : task.kind === 'break'
        ? colors.outlineVariant
        : task.kind === 'signoff'
          ? colors.emerald
          : colors.primaryContainer;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={task.title}
      onPress={onPress}
      style={({ pressed }) => [
        styles.compactRow,
        pressed && styles.pressed,
      ]}
    >
      <View style={[styles.compactDot, { backgroundColor: dotColor }]} />
      <View style={styles.flex}>
        <Text style={styles.compactTitle} numberOfLines={1}>
          {task.title}
        </Text>
        <Text style={styles.compactMeta} numberOfLines={1}>
          {task.startLabel} · {task.workspace}
        </Text>
      </View>
      {meta ? (
        <View
          style={[
            styles.compactStatus,
            meta.tone === 'success' ? styles.readyPill : styles.draftPill,
          ]}
        >
          <Text
            style={[
              styles.compactStatusText,
              meta.tone === 'success' ? styles.readyText : styles.draftText,
            ]}
          >
            {meta.label}
          </Text>
        </View>
      ) : null}
      <ChevronGlyph direction="right" color={colors.secondary} size={13} />
    </Pressable>
  );
}

function AvatarStack({ people, extra, ring }) {
  const tints = ['#f9c98a', '#a7e8cc', '#cdbff5'];

  return (
    <View style={styles.avatarStack}>
      {people.map((label, index) => (
        <View
          key={`${label}-${index}`}
          style={[
            styles.stackAvatar,
            index > 0 && styles.stackAvatarOverlap,
            { backgroundColor: tints[index % tints.length], borderColor: ring },
          ]}
        >
          <Text style={styles.stackAvatarText}>{label}</Text>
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

function SyncDot({ label }) {
  return (
    <View style={styles.syncDotWrap}>
      <CheckGlyph color={colors.onTertiaryFixed} size={11} />
      <Text style={styles.syncDotText}>{label}</Text>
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
    minWidth: 0,
  },

  /* Title + segmented control */
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  screenTitle: {
    ...type.headlineMobile,
  },
  segmented: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    padding: 3,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainer,
    ...shadows.chip,
  },
  segment: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: radii.pill,
  },
  segmentActive: {
    backgroundColor: colors.inverseSurface,
    ...shadows.chip,
  },
  segmentText: {
    ...type.labelMd,
    color: colors.secondary,
  },
  segmentTextActive: {
    color: colors.inverseOnSurface,
  },
  carousel: {
    marginBottom: spacing.md,
  },

  /* Status */
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginBottom: spacing.xl,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainerLow,
    ...shadows.chip,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: radii.pill,
    backgroundColor: colors.tertiaryContainer,
  },
  statusText: {
    ...type.labelMd,
    color: colors.onSurface,
    fontSize: 10.5,
  },

  /* Schedule */
  schedule: {
    gap: 14,
  },
  scheduleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  timeGutter: {
    width: 56,
    paddingTop: 4,
    alignItems: 'flex-end',
  },
  timeLabel: {
    ...type.labelSm,
    color: colors.secondary,
    letterSpacing: 0.3,
  },
  timeLabelCurrent: {
    color: colors.onSurface,
    fontFamily: 'PlusJakartaSans_800ExtraBold',
  },
  nowPill: {
    marginTop: 3,
    paddingHorizontal: 7,
    paddingVertical: 1,
    borderRadius: radii.pill,
    backgroundColor: colors.primaryContainer,
  },
  nowPillText: {
    fontSize: 9,
    fontFamily: 'PlusJakartaSans_800ExtraBold',
    color: colors.onPrimaryFixed,
  },
  blockArea: {
    flex: 1,
    minWidth: 0,
  },
  block: {
    borderRadius: radii.lg,
    padding: spacing.lg,
  },
  blockPressed: {
    transform: [{ scale: 0.99 }],
    opacity: 0.97,
  },
  blockTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  blockFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.md,
    paddingTop: spacing.sm,
  },
  doneText: {
    textDecorationLine: 'line-through',
    opacity: 0.75,
  },

  /* Now marker + inline axis */
  nowLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: spacing.sm,
  },
  nowLineDot: {
    width: 9,
    height: 9,
    borderRadius: radii.pill,
    backgroundColor: colors.primaryContainer,
    ...shadows.chip,
  },
  nowLineBar: {
    flex: 1,
    height: 2,
    borderRadius: radii.pill,
    backgroundColor: colors.primaryContainer,
  },
  inlineAxis: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
  },
  axisLine: {
    flex: 1,
    height: 1,
    backgroundColor: colors.surfaceContainerHigh,
  },
  axisLabel: {
    ...type.labelSm,
    color: colors.secondary,
  },

  /* Meeting block */
  meetingBlock: {
    backgroundColor: colors.tertiaryFixed,
    ...shadows.card,
  },
  meetingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255,255,255,0.75)',
    flexShrink: 1,
  },
  meetingPillText: {
    fontSize: 9.5,
    fontFamily: 'PlusJakartaSans_700Bold',
    color: colors.onTertiaryFixed,
    flexShrink: 1,
  },
  joinedPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: radii.pill,
    backgroundColor: colors.tertiary,
  },
  joinedPillText: {
    fontSize: 9,
    fontFamily: 'PlusJakartaSans_700Bold',
    color: colors.onTertiary,
  },
  meetingTitle: {
    ...type.headlineSm,
    color: colors.onTertiaryFixed,
  },
  meetingTime: {
    ...type.bodySm,
    color: colors.onTertiaryFixed,
    opacity: 0.8,
    marginTop: 2,
  },

  /* Urgent block */
  urgentBlock: {
    backgroundColor: colors.primaryFixed,
    ...shadows.card,
  },
  urgentPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: radii.pill,
    backgroundColor: colors.primaryContainer,
    ...shadows.chip,
  },
  urgentDot: {
    width: 5,
    height: 5,
    borderRadius: radii.pill,
    backgroundColor: colors.onPrimaryFixed,
  },
  urgentPillText: {
    fontSize: 8.5,
    fontFamily: 'PlusJakartaSans_800ExtraBold',
    letterSpacing: 0.4,
    color: colors.onPrimaryFixed,
  },
  urgentAlloc: {
    ...type.labelMd,
    color: colors.onPrimaryFixed,
    opacity: 0.8,
  },
  urgentTitle: {
    ...type.headlineSm,
    color: colors.onPrimaryFixed,
  },
  urgentTime: {
    ...type.bodySm,
    color: colors.onPrimaryFixed,
    opacity: 0.8,
    marginTop: 2,
  },
  urgentMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  urgentMetaText: {
    ...type.labelMd,
    color: colors.onPrimaryFixed,
    fontSize: 10.5,
  },
  playCircle: {
    width: 30,
    height: 30,
    borderRadius: radii.pill,
    backgroundColor: colors.inverseSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playGlyph: {
    color: colors.inverseOnSurface,
    fontSize: 11,
    marginLeft: 1,
  },

  /* Break block */
  breakBlock: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surfaceContainerLow,
    ...shadows.chip,
  },
  breakIcon: {
    width: 40,
    height: 40,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainerLowest,
    alignItems: 'center',
    justifyContent: 'center',
  },
  breakGlyph: {
    fontSize: 16,
  },
  breakTitle: {
    ...type.headlineSm,
    fontSize: 14.5,
    lineHeight: 19,
  },
  breakSub: {
    ...type.bodySm,
    marginTop: 1,
    fontSize: 11,
  },
  breakPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainerLowest,
  },
  breakPillText: {
    fontSize: 9,
    fontFamily: 'PlusJakartaSans_700Bold',
    color: colors.secondary,
  },

  /* Simple light block */
  simpleBlock: {
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
    ...shadows.card,
  },
  simpleMeta: {
    ...type.bodySm,
    color: colors.secondary,
    flexShrink: 1,
    fontSize: 11,
  },
  simpleStatus: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: radii.pill,
  },
  readyPill: {
    backgroundColor: colors.emeraldSoft,
  },
  draftPill: {
    backgroundColor: colors.surfaceContainer,
  },
  simpleStatusText: {
    fontSize: 9,
    fontFamily: 'PlusJakartaSans_700Bold',
  },
  readyText: {
    color: colors.emerald,
  },
  draftText: {
    color: colors.onSecondaryContainer,
  },
  simpleTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  simpleTitle: {
    ...type.headlineSm,
    fontSize: 15,
    lineHeight: 20,
    flex: 1,
  },

  /* Empty day */
  emptySchedule: {
    alignItems: 'center',
    paddingVertical: spacing.xxl,
    paddingHorizontal: spacing.xl,
    borderRadius: radii.xl,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
    ...shadows.card,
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

  /* Week */
  weekWrap: {
    gap: 12,
  },
  weekSummary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radii.xl,
    backgroundColor: colors.inverseSurface,
    ...shadows.floating,
  },
  weekSummaryTitle: {
    ...type.headlineSm,
    color: colors.inverseOnSurface,
  },
  weekSummarySub: {
    ...type.bodySm,
    color: colors.white70,
    marginTop: 2,
  },
  weekStats: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  weekStat: {
    alignItems: 'flex-end',
  },
  weekStatValue: {
    fontSize: 15,
    fontFamily: 'PlusJakartaSans_800ExtraBold',
    color: colors.primaryContainer,
  },
  weekStatLabel: {
    fontSize: 8.5,
    fontFamily: 'PlusJakartaSans_700Bold',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    color: colors.white70,
  },
  weekStatDivider: {
    width: 1,
    height: 26,
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
  weekDay: {
    borderRadius: radii.xl,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
    overflow: 'hidden',
  },
  weekDayActive: {
    borderColor: colors.primaryContainer,
    ...shadows.card,
  },
  weekDayHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
  },
  weekDayBadge: {
    width: 38,
    height: 38,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekDayBadgeActive: {
    backgroundColor: colors.primaryContainer,
  },
  weekDayBadgeToday: {
    borderWidth: 1.5,
    borderColor: colors.primaryContainer,
  },
  weekDayBadgeText: {
    fontSize: 15,
    fontFamily: 'PlusJakartaSans_800ExtraBold',
    color: colors.onSurface,
  },
  weekDayBadgeTextActive: {
    color: colors.onPrimaryFixed,
  },
  weekDayName: {
    ...type.labelLg,
    color: colors.onSurface,
  },
  weekDayMeta: {
    ...type.bodySm,
    color: colors.secondary,
    marginTop: 1,
    fontSize: 11,
  },
  todayPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: radii.pill,
    backgroundColor: colors.amberSoft,
  },
  todayPillText: {
    fontSize: 8.5,
    fontFamily: 'PlusJakartaSans_700Bold',
    color: '#92400e',
  },
  weekDayBody: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
    gap: 8,
  },
  weekDayEmpty: {
    ...type.bodySm,
    color: colors.secondary,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
  },

  /* Month */
  monthWrap: {
    gap: spacing.md,
  },
  monthHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  monthTitle: {
    ...type.headlineSm,
    color: colors.onSurface,
  },
  monthSub: {
    ...type.bodySm,
    color: colors.secondary,
    marginTop: 2,
  },
  monthLegend: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  monthLegendDot: {
    width: 6,
    height: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.primaryContainer,
  },
  monthLegendText: {
    ...type.labelSm,
    color: colors.secondary,
  },
  weekdayRow: {
    flexDirection: 'row',
    marginTop: spacing.xs,
  },
  weekdayCell: {
    width: `${100 / 7}%`,
    textAlign: 'center',
    ...type.labelSm,
    fontSize: 9,
    color: colors.secondary,
    textTransform: 'uppercase',
  },
  monthGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    backgroundColor: colors.surfaceContainerLowest,
    borderRadius: radii.xl,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
    paddingVertical: spacing.sm,
    ...shadows.chip,
  },
  monthCell: {
    width: `${100 / 7}%`,
    alignItems: 'center',
    paddingVertical: 5,
  },
  monthDay: {
    width: 34,
    height: 34,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthDayActive: {
    backgroundColor: colors.primaryContainer,
    ...shadows.accent,
  },
  monthDayToday: {
    borderWidth: 1.5,
    borderColor: colors.primaryContainer,
  },
  monthDayText: {
    fontSize: 12.5,
    fontFamily: 'PlusJakartaSans_600SemiBold',
    color: colors.onSurface,
  },
  monthDayTextActive: {
    color: colors.onPrimaryFixed,
    fontFamily: 'PlusJakartaSans_800ExtraBold',
  },
  monthDayTextToday: {
    color: colors.primary,
    fontFamily: 'PlusJakartaSans_800ExtraBold',
  },
  dotsRow: {
    flexDirection: 'row',
    gap: 2,
    height: 6,
    marginTop: 3,
    alignItems: 'center',
  },
  monthDot: {
    width: 4,
    height: 4,
    borderRadius: radii.pill,
    backgroundColor: colors.primaryContainer,
  },
  monthDotActive: {
    backgroundColor: colors.onPrimaryFixed,
  },
  monthAgendaHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.sm,
  },
  monthAgendaTitle: {
    ...type.labelLg,
    color: colors.onSurface,
  },
  monthAgendaMeta: {
    ...type.labelSm,
    color: colors.secondary,
  },
  monthEmpty: {
    ...type.bodySm,
    color: colors.secondary,
    paddingVertical: spacing.lg,
    textAlign: 'center',
  },

  /* Compact rows (week + month) */
  compactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceContainerLow,
  },
  compactDot: {
    width: 6,
    height: 6,
    borderRadius: radii.pill,
  },
  compactTitle: {
    ...type.labelMd,
    color: colors.onSurface,
    fontSize: 12,
  },
  compactMeta: {
    ...type.bodySm,
    color: colors.secondary,
    marginTop: 1,
    fontSize: 10.5,
  },
  compactStatus: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: radii.pill,
  },
  compactStatusText: {
    fontSize: 8.5,
    fontFamily: 'PlusJakartaSans_700Bold',
  },

  /* Avatars */
  avatarStack: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  stackAvatar: {
    width: 26,
    height: 26,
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
    fontSize: 9.5,
    fontFamily: 'PlusJakartaSans_800ExtraBold',
    color: 'rgba(26,27,34,0.75)',
  },
  stackAvatarExtraText: {
    fontSize: 9,
    fontFamily: 'PlusJakartaSans_800ExtraBold',
    color: colors.onTertiaryFixed,
  },
  syncDotWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  syncDotText: {
    ...type.labelMd,
    color: colors.onTertiaryFixed,
    fontSize: 10.5,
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
  pressed: {
    opacity: 0.7,
  },
});
