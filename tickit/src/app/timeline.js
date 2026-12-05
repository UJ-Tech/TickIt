import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  ArrowRightGlyph,
  BoltGlyph,
  CalendarIcon,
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
  isOnTrackStatus,
  MONTH_META,
  monthCellsFor,
  ordinalToDateInfo,
  TODAY_ORDINAL,
  tasksForOrdinal,
  WEEKDAY_LONG,
  WEEKDAY_MIN,
  weekDaysFor,
} from '../data/tasks';
import { approveTask, hydrateTasks, retrySync, useTasks } from '../store/tasks';
import { useWorkspace } from '../store/workspace';
import { colors, radii, shadows, spacing, type } from '../theme/tokens';

const VIEWS = ['Day', 'Week', 'Month'];
const MAX_ORDINAL = 60;

export default function TimelineScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const { tasks, syncState } = useTasks();
  const { name: workspaceName } = useWorkspace();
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
  const isToday = activeOrdinal === TODAY_ORDINAL;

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
          workspace={workspaceName}
          profileLabel="S"
          unread
          onSearch={() => setSearchOpen(true)}
        />

        <View style={styles.titleRow}>
          <View style={styles.titleCopy}>
            <Text style={styles.screenTitle}>Timeline</Text>
            <Text style={styles.screenSub}>
              {activeInfo.monthLabel} · Week {Math.floor(activeOrdinal / 7) + 1}
            </Text>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Jump to today"
            accessibilityState={{ disabled: isToday }}
            disabled={isToday}
            onPress={() => setActiveOrdinal(TODAY_ORDINAL)}
            style={({ pressed }) => [
              styles.todayBtn,
              isToday && styles.todayBtnDisabled,
              pressed && !isToday && styles.pressed,
            ]}
          >
            <Text
              style={[
                styles.todayBtnText,
                isToday && styles.todayBtnTextDisabled,
              ]}
            >
              Today
            </Text>
          </Pressable>
        </View>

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

        <View style={styles.carousel}>
          <DateCarousel activeKey={activeInfo.key} onSelect={selectDay} />
        </View>

        <View style={styles.statusRow}>
          <View style={styles.statusPill}>
            <View style={styles.statusDot} />
            <Text style={styles.statusText}>
              {WEEKDAY_LONG[activeInfo.weekdayIndex].slice(0, 3)} {activeInfo.day}{' '}
              · {scheduled.length} block{scheduled.length === 1 ? '' : 's'}
            </Text>
          </View>
          <SyncPill state={syncState} onRetry={retrySync} />
        </View>

        {view === 'Day' ? (
          <DayView
            activeOrdinal={activeOrdinal}
            activeInfo={activeInfo}
            scheduled={scheduled}
            wrapTask={wrapTask}
            isToday={isToday}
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
            onAdd={() => router.push('/quick-add')}
          />
        ) : null}

        {view === 'Month' ? (
          <MonthView
            activeOrdinal={activeOrdinal}
            tasks={tasks}
            onSelectDay={selectDay}
            onOpenTask={openTask}
            onAdd={() => router.push('/quick-add')}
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
  activeInfo,
  scheduled,
  wrapTask,
  isToday,
  onOpenTask,
  onAdd,
}) {
  const focusMinutes = scheduled.reduce(
    (sum, task) => sum + (task.deepMinutes || 0),
    0,
  );
  const doneCount = scheduled.filter((task) =>
    isOnTrackStatus(task.status),
  ).length;
  const percent = scheduled.length
    ? Math.round((doneCount / scheduled.length) * 100)
    : 0;

  return (
    <View style={styles.dayWrap}>
      <View style={styles.dayHero}>
        <View style={styles.dayHeroTop}>
          <View style={styles.dayHeroCopy}>
            <Text style={styles.dayHeroKicker}>
              {isToday ? 'TODAY' : 'DAY PLAN'}
            </Text>
            <Text style={styles.dayHeroTitle}>
              {WEEKDAY_LONG[activeInfo.weekdayIndex]}
            </Text>
            <Text style={styles.dayHeroDate}>
              {activeInfo.monthShort} {activeInfo.day}, 2024
            </Text>
          </View>

          <View style={styles.dayHeroCount}>
            <Text style={styles.dayHeroCountValue}>{scheduled.length}</Text>
            <Text style={styles.dayHeroCountLabel}>blocks</Text>
          </View>
        </View>

        <View style={styles.dayHeroStats}>
          <View style={styles.dayHeroStat}>
            <Text style={styles.dayHeroStatValue}>
              {formatDeepMinutes(focusMinutes)}
            </Text>
            <Text style={styles.dayHeroStatLabel}>Focus</Text>
          </View>
          <View style={styles.dayHeroDivider} />
          <View style={styles.dayHeroStat}>
            <Text style={styles.dayHeroStatValue}>{doneCount}</Text>
            <Text style={styles.dayHeroStatLabel}>Done</Text>
          </View>
          <View style={styles.dayHeroDivider} />
          <View style={styles.dayHeroStat}>
            <Text style={styles.dayHeroStatValue}>{percent}%</Text>
            <Text style={styles.dayHeroStatLabel}>On track</Text>
          </View>
        </View>

        <View style={styles.dayProgress}>
          <View style={[styles.dayProgressFill, { width: `${percent}%` }]} />
        </View>
      </View>

      {scheduled.length ? (
        <>
          <View style={styles.swipeHint}>
            <Text style={styles.swipeHintText}>
              Swipe a card left to approve · right to edit
            </Text>
          </View>

          <View style={styles.dayRail}>
            {scheduled.map((task, index) => {
              const isNow =
                isToday && task.kind === 'focus' && !isDoneStatus(task.status);

              return (
                <View key={task.id} style={styles.railRow}>
                  <View style={styles.railTime}>
                    <Text style={styles.railStart}>
                      {task.startLabel.replace(' ', '\n')}
                    </Text>
                    <Text style={styles.railEnd}>{task.endLabel}</Text>
                    {isNow ? (
                      <View style={styles.nowPill}>
                        <Text style={styles.nowPillText}>Now</Text>
                      </View>
                    ) : null}
                  </View>

                  <View style={styles.railTrack}>
                    <View
                      style={[
                        styles.railDot,
                        { backgroundColor: taskColor(task) },
                      ]}
                    />
                    {index < scheduled.length - 1 ? (
                      <View style={styles.railLine} />
                    ) : null}
                  </View>

                  <View style={styles.railCard}>
                    <SwipeableRow
                      radius={radii.lg}
                      onApprove={() => approveTask(task.id)}
                      onEdit={() => onOpenTask(task)}
                    >
                      <DayBlock
                        task={task}
                        isNow={isNow}
                        onOpen={() => onOpenTask(task)}
                      />
                    </SwipeableRow>
                  </View>
                </View>
              );
            })}
          </View>
        </>
      ) : (
        <EmptyPlan
          title={`Nothing scheduled for ${WEEKDAY_LONG[activeInfo.weekdayIndex]} ${activeInfo.day}`}
          subtitle="Keep the space open, or plan one small block."
          onAdd={onAdd}
        />
      )}

      {wrapTask ? (
        <View style={styles.wrapAxis}>
          <View style={styles.axisLine} />
          <Text style={styles.axisLabel}>
            {wrapTask.startLabel} · {wrapTask.title}
          </Text>
          <View style={styles.axisLine} />
        </View>
      ) : null}

      {wrapTask ? <Text style={styles.footNote}>Wrap-up ends the day</Text> : null}
    </View>
  );
}

function DayBlock({ task, isNow, onOpen }) {
  if (task.kind === 'meeting') {
    return <MeetingBlock task={task} onOpen={onOpen} />;
  }
  if (task.kind === 'focus') {
    return <FocusBlock task={task} isNow={isNow} onOpen={onOpen} />;
  }
  if (task.kind === 'break') {
    return <BreakBlock task={task} onOpen={onOpen} />;
  }
  return <SimpleBlock task={task} onOpen={onOpen} />;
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
          <Text style={styles.meetingPillText} numberOfLines={1}>
            {task.meta}
          </Text>
        </View>
        <View style={styles.joinedPill}>
          <Text style={styles.joinedPillText}>{meta?.label || 'Join'}</Text>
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

function FocusBlock({ task, isNow, onOpen }) {
  const done = isDoneStatus(task.status);
  const meta = statusLabelFor(task);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={task.title}
      onPress={onOpen}
      style={({ pressed }) => [
        styles.block,
        styles.focusBlock,
        pressed && styles.blockPressed,
      ]}
    >
      <View style={styles.blockTopRow}>
        <View style={styles.focusPill}>
          <View style={styles.focusDot} />
          <Text style={styles.focusPillText}>
            {done ? 'FOCUS COMPLETE' : isNow ? 'FOCUS NOW' : 'URGENT FOCUS'}
          </Text>
        </View>
        <Text style={styles.focusAlloc}>
          {isNow ? 'Now' : meta?.label || formatDeepMinutes(task.deepMinutes)}
        </Text>
      </View>

      <Text style={[styles.focusTitle, done && styles.doneText]}>
        {task.title}
      </Text>
      <Text style={styles.focusTime}>
        {task.startLabel} – {task.endLabel} · Deep work
      </Text>

      <View style={styles.blockFooter}>
        <View style={styles.focusMeta}>
          <BoltGlyph color={colors.onPrimaryFixed} size={14} />
          <Text style={styles.focusMetaText}>
            {done ? 'Completed this block' : 'Active focus session'}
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
          {task.startLabel} · {task.meta}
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
          {task.startLabel} – {task.endLabel}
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

      <Text style={styles.simpleMetaLine} numberOfLines={1}>
        {task.workspace} · {task.meta}
      </Text>
    </Pressable>
  );
}

/* ----------------------------------------------------------------- Week */

function WeekView({ activeOrdinal, tasks, onSelectDay, onOpenTask, onAdd }) {
  const week = weekDaysFor(activeOrdinal);
  const first = week[0];
  const last = week[6];
  const selectedDay = week.find((day) => day.ordinal === activeOrdinal) || first;
  const weekOrdinals = new Set(week.map((day) => day.ordinal));
  const weekTasks = tasks.filter(
    (task) => weekOrdinals.has(task.ordinal) && task.kind !== 'wrap',
  );
  const selectedTasks = tasksForOrdinal(tasks, activeOrdinal).filter(
    (task) => task.kind !== 'wrap',
  );
  const focusMinutes = weekTasks.reduce(
    (sum, task) => sum + (task.deepMinutes || 0),
    0,
  );
  const doneCount = weekTasks.filter((task) =>
    isOnTrackStatus(task.status),
  ).length;

  const shiftWeek = (delta) => {
    const target = Math.min(
      MAX_ORDINAL,
      Math.max(0, activeOrdinal + delta * 7),
    );
    onSelectDay(ordinalToDateInfo(target));
  };

  const canPrev = activeOrdinal - 7 >= 0;
  const canNext = activeOrdinal + 7 <= MAX_ORDINAL;

  return (
    <View style={styles.weekWrap}>
      <View style={styles.weekHero}>
        <View style={styles.weekHeroTop}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Previous week"
            disabled={!canPrev}
            onPress={() => shiftWeek(-1)}
            style={({ pressed }) => [
              styles.weekNav,
              !canPrev && styles.weekNavDisabled,
              pressed && canPrev && styles.navPressed,
            ]}
          >
            <Text style={styles.weekNavText}>‹</Text>
          </Pressable>

          <View style={styles.weekHeroCopy}>
            <Text style={styles.weekHeroKicker}>
              WEEK {Math.floor(activeOrdinal / 7) + 1}
            </Text>
            <Text style={styles.weekHeroTitle}>
              {first.monthShort} {first.day} – {last.monthShort} {last.day}
            </Text>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Next week"
            disabled={!canNext}
            onPress={() => shiftWeek(1)}
            style={({ pressed }) => [
              styles.weekNav,
              !canNext && styles.weekNavDisabled,
              pressed && canNext && styles.navPressed,
            ]}
          >
            <Text style={styles.weekNavText}>›</Text>
          </Pressable>
        </View>

        <View style={styles.weekHeroStats}>
          <View style={styles.weekHeroStat}>
            <Text style={styles.weekHeroStatValue}>{weekTasks.length}</Text>
            <Text style={styles.weekHeroStatLabel}>Blocks</Text>
          </View>
          <View style={styles.weekHeroDivider} />
          <View style={styles.weekHeroStat}>
            <Text style={styles.weekHeroStatValue}>
              {formatDeepMinutes(focusMinutes)}
            </Text>
            <Text style={styles.weekHeroStatLabel}>Focus</Text>
          </View>
          <View style={styles.weekHeroDivider} />
          <View style={styles.weekHeroStat}>
            <Text style={styles.weekHeroStatValue}>{doneCount}</Text>
            <Text style={styles.weekHeroStatLabel}>Done</Text>
          </View>
        </View>
      </View>

      <View style={styles.weekStrip}>
        {week.map((day) => {
          const isActive = day.ordinal === activeOrdinal;
          const isDayToday = day.ordinal === TODAY_ORDINAL;
          const dayTasks = tasksForOrdinal(tasks, day.ordinal).filter(
            (task) => task.kind !== 'wrap',
          );

          return (
            <Pressable
              key={day.key}
              accessibilityRole="button"
              accessibilityLabel={`${WEEKDAY_LONG[day.weekdayIndex]} ${day.day}`}
              accessibilityState={{ selected: isActive }}
              onPress={() => onSelectDay(day)}
              style={({ pressed }) => [
                styles.weekCol,
                isActive && styles.weekColActive,
                pressed && styles.pressed,
              ]}
            >
              <Text
                style={[
                  styles.weekColDay,
                  isActive && styles.weekColDayActive,
                ]}
              >
                {WEEKDAY_MIN[day.weekdayIndex]}
              </Text>

              <View
                style={[
                  styles.weekColDate,
                  isActive && styles.weekColDateActive,
                  !isActive && isDayToday && styles.weekColDateToday,
                ]}
              >
                <Text
                  style={[
                    styles.weekColDateText,
                    isActive && styles.weekColDateTextActive,
                    !isActive && isDayToday && styles.weekColDateTextToday,
                  ]}
                >
                  {day.day}
                </Text>
              </View>

              <View style={styles.weekColBars}>
                {dayTasks.slice(0, 3).map((task) => (
                  <View
                    key={task.id}
                    style={[
                      styles.weekColBar,
                      { backgroundColor: taskColor(task) },
                      isActive && styles.weekColBarActive,
                    ]}
                  />
                ))}
              </View>

              <Text
                style={[
                  styles.weekColCount,
                  isActive && styles.weekColCountActive,
                ]}
              >
                {dayTasks.length || '–'}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.agendaHeader}>
        <View>
          <Text style={styles.agendaTitle}>
            {WEEKDAY_LONG[selectedDay.weekdayIndex]} {selectedDay.monthShort}{' '}
            {selectedDay.day}
          </Text>
          <Text style={styles.agendaSub}>
            {selectedTasks.length
              ? `${selectedTasks.length} block${selectedTasks.length === 1 ? '' : 's'} planned`
              : 'Nothing planned yet'}
          </Text>
        </View>
        {selectedDay.ordinal === TODAY_ORDINAL ? (
          <View style={styles.todayPill}>
            <Text style={styles.todayPillText}>Today</Text>
          </View>
        ) : null}
      </View>

      {selectedTasks.length ? (
        selectedTasks.map((task) => (
          <AgendaCard
            key={task.id}
            task={task}
            onPress={() => onOpenTask(task)}
          />
        ))
      ) : (
        <EmptyPlan
          title="A clear day"
          subtitle="Nothing is scheduled. Leave it open or add a small block."
          onAdd={onAdd}
          compact
        />
      )}
    </View>
  );
}

/* ---------------------------------------------------------------- Month */

function MonthView({ activeOrdinal, tasks, onSelectDay, onOpenTask, onAdd }) {
  const selectedInfo = ordinalToDateInfo(activeOrdinal);
  const meta = MONTH_META[selectedInfo.month] ?? MONTH_META[10];
  const cells = monthCellsFor(selectedInfo.month);
  const monthStart = meta.firstOrdinal;
  const monthEnd = meta.firstOrdinal + meta.days - 1;
  const monthTasks = tasks.filter(
    (task) =>
      task.ordinal >= monthStart &&
      task.ordinal <= monthEnd &&
      task.kind !== 'wrap',
  );
  const focusMinutes = monthTasks.reduce(
    (sum, task) => sum + (task.deepMinutes || 0),
    0,
  );
  const selectedTasks = tasksForOrdinal(tasks, activeOrdinal).filter(
    (task) => task.kind !== 'wrap',
  );

  const shiftMonth = (delta) => {
    const next = MONTH_META[selectedInfo.month + delta];
    if (!next) return;
    const day = Math.min(selectedInfo.day, next.days);
    onSelectDay(ordinalToDateInfo(next.firstOrdinal + day - 1));
  };

  const canPrev = Boolean(MONTH_META[selectedInfo.month - 1]);
  const canNext = Boolean(MONTH_META[selectedInfo.month + 1]);

  return (
    <View style={styles.monthWrap}>
      <View style={styles.monthHeader}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Previous month"
          disabled={!canPrev}
          onPress={() => shiftMonth(-1)}
          style={({ pressed }) => [
            styles.monthNav,
            !canPrev && styles.monthNavDisabled,
            pressed && canPrev && styles.navPressed,
          ]}
        >
          <Text style={styles.monthNavText}>‹</Text>
        </Pressable>

        <View style={styles.monthHeaderCopy}>
          <Text style={styles.monthTitle}>{meta.label}</Text>
          <Text style={styles.monthSub}>
            {monthTasks.length} blocks · {formatDeepMinutes(focusMinutes)} focus
          </Text>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Next month"
          disabled={!canNext}
          onPress={() => shiftMonth(1)}
          style={({ pressed }) => [
            styles.monthNav,
            !canNext && styles.monthNavDisabled,
            pressed && canNext && styles.navPressed,
          ]}
        >
          <Text style={styles.monthNavText}>›</Text>
        </Pressable>
      </View>

      <View style={styles.weekdayRow}>
        {WEEKDAY_MIN.map((label, index) => (
          <Text key={`${label}-${index}`} style={styles.weekdayCell}>
            {label}
          </Text>
        ))}
      </View>

      <View style={styles.monthGrid}>
        {cells.map((cell) => {
          if (cell.blank) {
            return <View key={cell.key} style={styles.monthCell} />;
          }

          const cellTasks = tasksForOrdinal(tasks, cell.ordinal).filter(
            (task) => task.kind !== 'wrap',
          );
          const isActive = cell.ordinal === activeOrdinal;
          const isDayToday = cell.ordinal === TODAY_ORDINAL;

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
                  !isActive && isDayToday && styles.monthDayToday,
                ]}
              >
                <Text
                  style={[
                    styles.monthDayText,
                    isActive && styles.monthDayTextActive,
                    !isActive && isDayToday && styles.monthDayTextToday,
                  ]}
                >
                  {cell.day}
                </Text>
              </View>

              <View style={styles.monthBars}>
                {cellTasks.slice(0, 3).map((task) => (
                  <View
                    key={task.id}
                    style={[
                      styles.monthBar,
                      { backgroundColor: taskColor(task) },
                      isActive && styles.monthBarActive,
                    ]}
                  />
                ))}
              </View>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.agendaHeader}>
        <View>
          <Text style={styles.agendaTitle}>
            {WEEKDAY_LONG[selectedInfo.weekdayIndex]}{' '}
            {selectedInfo.monthShort} {selectedInfo.day}
          </Text>
          <Text style={styles.agendaSub}>
            {selectedTasks.length
              ? `${selectedTasks.length} block${selectedTasks.length === 1 ? '' : 's'} planned`
              : 'Nothing planned yet'}
          </Text>
        </View>
        {activeOrdinal === TODAY_ORDINAL ? (
          <View style={styles.todayPill}>
            <Text style={styles.todayPillText}>Today</Text>
          </View>
        ) : null}
      </View>

      {selectedTasks.length ? (
        selectedTasks.map((task) => (
          <AgendaCard
            key={task.id}
            task={task}
            onPress={() => onOpenTask(task)}
          />
        ))
      ) : (
        <EmptyPlan
          title="A clear day"
          subtitle="Pick another day, or add a small block."
          onAdd={onAdd}
          compact
        />
      )}
    </View>
  );
}

/* ------------------------------------------------------------- Shared bits */

function AgendaCard({ task, onPress }) {
  const meta = statusLabelFor(task);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={task.title}
      onPress={onPress}
      style={({ pressed }) => [
        styles.agendaCard,
        pressed && styles.pressed,
      ]}
    >
      <View
        style={[styles.agendaRail, { backgroundColor: taskColor(task) }]}
      />

      <View style={styles.agendaTime}>
        <Text style={styles.agendaStart}>{task.startLabel}</Text>
        <View
          style={[styles.agendaTimeDot, { backgroundColor: taskColor(task) }]}
        />
      </View>

      <View style={styles.agendaBody}>
        <Text style={styles.agendaCardTitle} numberOfLines={2}>
          {task.title}
        </Text>
        <Text style={styles.agendaCardMeta} numberOfLines={1}>
          {task.workspace}
          {task.meta ? ` · ${task.meta}` : ''}
        </Text>
      </View>

      {meta ? (
        <View
          style={[
            styles.agendaStatus,
            meta.tone === 'success' ? styles.readyPill : styles.draftPill,
          ]}
        >
          <Text
            style={[
              styles.agendaStatusText,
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

function EmptyPlan({ title, subtitle, onAdd, compact = false }) {
  return (
    <View style={[styles.emptyPlan, compact && styles.emptyPlanCompact]}>
      <View style={styles.emptyIcon}>
        <CalendarIcon color={colors.primary} size={18} />
      </View>
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptySub}>{subtitle}</Text>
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

function statusLabelFor(task) {
  if (task.status === 'approved') return { label: 'Approved', tone: 'success' };
  if (task.status === 'done') return { label: 'Done', tone: 'success' };
  if (task.status === 'ready') return { label: 'Ready', tone: 'success' };
  if (task.status === 'joined') return { label: 'Joined', tone: 'success' };
  if (task.status === 'draft') return { label: 'Draft', tone: 'muted' };
  return null;
}

function taskColor(task) {
  if (task.kind === 'meeting') return colors.tertiary;
  if (task.kind === 'focus') return colors.primaryContainer;
  if (task.kind === 'break') return colors.outlineVariant;
  if (task.kind === 'signoff') return colors.emerald;
  return colors.primaryFixed;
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
  pressed: {
    opacity: 0.68,
  },

  /* Title */
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  titleCopy: {
    flex: 1,
    minWidth: 0,
  },
  screenTitle: {
    ...type.headlineMobile,
  },
  screenSub: {
    ...type.bodySm,
    color: colors.secondary,
    marginTop: 1,
  },
  todayBtn: {
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.amberSoft,
    borderWidth: 1,
    borderColor: 'rgba(245,158,11,0.28)',
  },
  todayBtnDisabled: {
    backgroundColor: colors.surfaceContainer,
    borderColor: colors.outlineSofter,
  },
  todayBtnText: {
    ...type.labelMd,
    color: '#92400e',
  },
  todayBtnTextDisabled: {
    color: colors.secondary,
  },

  /* Segmented control */
  segmented: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    padding: 4,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainer,
    marginBottom: spacing.md,
    ...shadows.chip,
  },
  segment: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 7,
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

  /* Status row */
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginBottom: spacing.lg,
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
    fontSize: 10.5,
    color: colors.onSurface,
  },

  /* Day */
  dayWrap: {
    gap: spacing.lg,
  },
  dayHero: {
    backgroundColor: colors.inverseSurface,
    borderRadius: radii.xl,
    padding: spacing.lg,
    ...shadows.floating,
  },
  dayHeroTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  dayHeroCopy: {
    flex: 1,
    minWidth: 0,
  },
  dayHeroKicker: {
    ...type.labelSm,
    color: colors.primaryContainer,
    letterSpacing: 1,
  },
  dayHeroTitle: {
    ...type.headlineMd,
    color: colors.inverseOnSurface,
    marginTop: 3,
  },
  dayHeroDate: {
    ...type.bodySm,
    color: colors.white70,
    marginTop: 1,
  },
  dayHeroCount: {
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 58,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: radii.lg,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  dayHeroCountValue: {
    fontSize: 22,
    lineHeight: 24,
    fontFamily: 'PlusJakartaSans_800ExtraBold',
    color: colors.primaryContainer,
  },
  dayHeroCountLabel: {
    ...type.labelSm,
    color: colors.white70,
    marginTop: 2,
  },
  dayHeroStats: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.lg,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.1)',
  },
  dayHeroStat: {
    flex: 1,
  },
  dayHeroStatValue: {
    fontSize: 15,
    fontFamily: 'PlusJakartaSans_800ExtraBold',
    color: colors.inverseOnSurface,
  },
  dayHeroStatLabel: {
    ...type.labelSm,
    color: colors.white70,
    marginTop: 2,
  },
  dayHeroDivider: {
    width: 1,
    height: 28,
    marginHorizontal: spacing.md,
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  dayProgress: {
    height: 5,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255,255,255,0.12)',
    marginTop: spacing.md,
    overflow: 'hidden',
  },
  dayProgressFill: {
    height: '100%',
    borderRadius: radii.pill,
    backgroundColor: colors.primaryContainer,
  },
  swipeHint: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainer,
  },
  swipeHintText: {
    ...type.labelSm,
    fontSize: 9,
    letterSpacing: 0.2,
    color: colors.secondary,
  },

  /* Day rail */
  dayRail: {
    gap: 0,
  },
  railRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 10,
  },
  railTime: {
    width: 52,
    paddingTop: 13,
    alignItems: 'flex-end',
  },
  railStart: {
    fontSize: 10,
    lineHeight: 12,
    fontFamily: 'PlusJakartaSans_800ExtraBold',
    color: colors.onSurface,
    textAlign: 'right',
  },
  railEnd: {
    ...type.labelSm,
    fontSize: 8.5,
    color: colors.secondary,
    marginTop: 3,
  },
  nowPill: {
    marginTop: 4,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: radii.pill,
    backgroundColor: colors.primaryContainer,
  },
  nowPillText: {
    fontSize: 8,
    fontFamily: 'PlusJakartaSans_800ExtraBold',
    color: colors.onPrimaryFixed,
  },
  railTrack: {
    width: 14,
    alignItems: 'center',
    paddingTop: 16,
  },
  railDot: {
    width: 9,
    height: 9,
    borderRadius: radii.pill,
  },
  railLine: {
    width: 2,
    flex: 1,
    marginTop: 4,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainerHigh,
  },
  railCard: {
    flex: 1,
    minWidth: 0,
    paddingBottom: 12,
  },

  /* Blocks */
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
    opacity: 0.72,
  },

  /* Meeting */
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

  /* Focus */
  focusBlock: {
    backgroundColor: colors.primaryFixed,
    ...shadows.card,
  },
  focusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: radii.pill,
    backgroundColor: colors.primaryContainer,
    ...shadows.chip,
  },
  focusDot: {
    width: 5,
    height: 5,
    borderRadius: radii.pill,
    backgroundColor: colors.onPrimaryFixed,
  },
  focusPillText: {
    fontSize: 8.5,
    fontFamily: 'PlusJakartaSans_800ExtraBold',
    letterSpacing: 0.4,
    color: colors.onPrimaryFixed,
  },
  focusAlloc: {
    ...type.labelMd,
    color: colors.onPrimaryFixed,
    opacity: 0.8,
  },
  focusTitle: {
    ...type.headlineSm,
    color: colors.onPrimaryFixed,
  },
  focusTime: {
    ...type.bodySm,
    color: colors.onPrimaryFixed,
    opacity: 0.8,
    marginTop: 2,
  },
  focusMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  focusMetaText: {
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

  /* Break */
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

  /* Simple */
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
    fontSize: 10.5,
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
  simpleMetaLine: {
    ...type.bodySm,
    color: colors.secondary,
    marginTop: 5,
    fontSize: 10.5,
  },

  /* Empty */
  emptyPlan: {
    alignItems: 'center',
    paddingVertical: spacing.xxl,
    paddingHorizontal: spacing.xl,
    borderRadius: radii.xl,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
    ...shadows.card,
  },
  emptyPlanCompact: {
    paddingVertical: spacing.xl,
  },
  emptyIcon: {
    width: 44,
    height: 44,
    borderRadius: radii.pill,
    backgroundColor: colors.amberSoft,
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

  /* Wrap axis */
  wrapAxis: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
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
  footNote: {
    ...type.labelSm,
    color: colors.secondary,
    textAlign: 'center',
    marginTop: -spacing.sm,
  },

  /* Week */
  weekWrap: {
    gap: spacing.md,
  },
  weekHero: {
    backgroundColor: colors.inverseSurface,
    borderRadius: radii.xl,
    padding: spacing.lg,
    ...shadows.floating,
  },
  weekHeroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  weekHeroCopy: {
    flex: 1,
    alignItems: 'center',
    minWidth: 0,
  },
  weekHeroKicker: {
    ...type.labelSm,
    color: colors.primaryContainer,
    letterSpacing: 1,
  },
  weekHeroTitle: {
    ...type.headlineMd,
    color: colors.inverseOnSurface,
    marginTop: 2,
  },
  weekNav: {
    width: 34,
    height: 34,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  weekNavDisabled: {
    opacity: 0.3,
  },
  weekNavText: {
    color: colors.inverseOnSurface,
    fontSize: 24,
    lineHeight: 26,
    fontFamily: 'PlusJakartaSans_500Medium',
    marginTop: -2,
  },
  navPressed: {
    transform: [{ scale: 0.94 }],
  },
  weekHeroStats: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.lg,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.1)',
  },
  weekHeroStat: {
    flex: 1,
    alignItems: 'center',
  },
  weekHeroStatValue: {
    fontSize: 16,
    fontFamily: 'PlusJakartaSans_800ExtraBold',
    color: colors.primaryContainer,
  },
  weekHeroStatLabel: {
    ...type.labelSm,
    color: colors.white70,
    marginTop: 2,
  },
  weekHeroDivider: {
    width: 1,
    height: 26,
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  weekStrip: {
    flexDirection: 'row',
    gap: 4,
  },
  weekCol: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
  },
  weekColActive: {
    backgroundColor: colors.amberSoft,
    borderColor: colors.primaryContainer,
    ...shadows.card,
  },
  weekColDay: {
    ...type.labelSm,
    fontSize: 8.5,
    color: colors.secondary,
    textTransform: 'uppercase',
  },
  weekColDayActive: {
    color: colors.onPrimaryFixed,
  },
  weekColDate: {
    width: 30,
    height: 30,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  weekColDateActive: {
    backgroundColor: colors.primaryContainer,
  },
  weekColDateToday: {
    borderWidth: 1.5,
    borderColor: colors.primaryContainer,
  },
  weekColDateText: {
    fontSize: 13,
    fontFamily: 'PlusJakartaSans_700Bold',
    color: colors.onSurface,
  },
  weekColDateTextActive: {
    color: colors.onPrimaryFixed,
    fontFamily: 'PlusJakartaSans_800ExtraBold',
  },
  weekColDateTextToday: {
    color: colors.primary,
  },
  weekColBars: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    height: 4,
    marginTop: 6,
  },
  weekColBar: {
    width: 7,
    height: 3,
    borderRadius: radii.pill,
  },
  weekColBarActive: {
    backgroundColor: colors.onPrimaryFixed,
  },
  weekColCount: {
    ...type.labelSm,
    fontSize: 8,
    color: colors.secondary,
    marginTop: 5,
  },
  weekColCountActive: {
    color: colors.onPrimaryFixed,
  },

  /* Agenda (week + month) */
  agendaHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginTop: spacing.sm,
    marginBottom: spacing.sm,
  },
  agendaTitle: {
    ...type.labelLg,
    color: colors.onSurface,
  },
  agendaSub: {
    ...type.bodySm,
    color: colors.secondary,
    marginTop: 1,
    fontSize: 11,
  },
  todayPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radii.pill,
    backgroundColor: colors.amberSoft,
  },
  todayPillText: {
    fontSize: 8.5,
    fontFamily: 'PlusJakartaSans_700Bold',
    color: '#92400e',
  },
  agendaCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: 10,
    paddingRight: 10,
    paddingLeft: 0,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
    marginBottom: 8,
    overflow: 'hidden',
    ...shadows.chip,
  },
  agendaRail: {
    width: 4,
    alignSelf: 'stretch',
    borderTopRightRadius: radii.pill,
    borderBottomRightRadius: radii.pill,
  },
  agendaTime: {
    width: 62,
    alignItems: 'flex-end',
    paddingLeft: 4,
  },
  agendaStart: {
    fontSize: 9.5,
    fontFamily: 'PlusJakartaSans_700Bold',
    color: colors.onSurface,
  },
  agendaTimeDot: {
    width: 5,
    height: 5,
    borderRadius: radii.pill,
    marginTop: 4,
  },
  agendaBody: {
    flex: 1,
    minWidth: 0,
  },
  agendaCardTitle: {
    ...type.labelMd,
    color: colors.onSurface,
    fontSize: 12,
    lineHeight: 16,
  },
  agendaCardMeta: {
    ...type.bodySm,
    color: colors.secondary,
    marginTop: 2,
    fontSize: 10,
  },
  agendaStatus: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: radii.pill,
  },
  agendaStatusText: {
    fontSize: 8.5,
    fontFamily: 'PlusJakartaSans_700Bold',
  },

  /* Month */
  monthWrap: {
    gap: spacing.sm,
  },
  monthHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: 4,
  },
  monthHeaderCopy: {
    flex: 1,
    alignItems: 'center',
    minWidth: 0,
  },
  monthNav: {
    width: 34,
    height: 34,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
    ...shadows.chip,
  },
  monthNavDisabled: {
    opacity: 0.35,
  },
  monthNavText: {
    color: colors.onSurface,
    fontSize: 24,
    lineHeight: 26,
    fontFamily: 'PlusJakartaSans_500Medium',
    marginTop: -2,
  },
  monthTitle: {
    ...type.headlineSm,
    color: colors.onSurface,
  },
  monthSub: {
    ...type.bodySm,
    color: colors.secondary,
    marginTop: 1,
    fontSize: 10.5,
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
    ...shadows.card,
  },
  monthCell: {
    width: `${100 / 7}%`,
    alignItems: 'center',
    paddingVertical: 4,
  },
  monthDay: {
    width: 32,
    height: 32,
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
    fontSize: 12,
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
  monthBars: {
    flexDirection: 'row',
    gap: 2,
    height: 5,
    marginTop: 3,
    alignItems: 'center',
  },
  monthBar: {
    width: 5,
    height: 3,
    borderRadius: radii.pill,
  },
  monthBarActive: {
    backgroundColor: colors.onPrimaryFixed,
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
});
