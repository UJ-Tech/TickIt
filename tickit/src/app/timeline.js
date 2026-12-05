import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  ArrowRightGlyph,
  BoltGlyph,
  ChevronGlyph,
  VideoGlyph,
  WarmBottomBar,
  WarmHeader,
  WeekStrip,
} from '../components/warm';
import { colors, radii, shadows, spacing, type } from '../theme/tokens';

const VIEWS = ['Day', 'Week', 'Month'];

export default function TimelineScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [view, setView] = useState('Day');
  const [activeDay, setActiveDay] = useState('tue');
  const [focusRunning, setFocusRunning] = useState(true);

  const goFocus = () => router.push('/task-focus');

  return (
    <View style={styles.root}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: insets.top + 10,
            paddingBottom: 200 + insets.bottom,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <WarmHeader workspace="Design Core" profileLabel="S" unread />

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

        <WeekStrip
          activeKey={activeDay}
          onSelect={setActiveDay}
          style={styles.weekStrip}
        />

        <View style={styles.statusRow}>
          <View style={styles.statusPill}>
            <View style={styles.statusDot} />
            <Text style={styles.statusText}>GMT-04 • Focus Mode On</Text>
          </View>
          <Text style={styles.statusMeta}>5 blocks today</Text>
        </View>

        <View style={styles.schedule}>
          <ScheduleRow time="09:00 AM">
            <MeetingBlock onPress={goFocus} />
          </ScheduleRow>

          <AxisRow time="10:00 AM" />

          <ScheduleRow time="11:00 AM" current>
            <View style={styles.nowLine}>
              <View style={styles.nowLineDot} />
              <View style={styles.nowLineBar} />
            </View>
            <UrgentBlock onPress={goFocus} />
          </ScheduleRow>

          <ScheduleRow time="12:00 PM">
            <BreakBlock onPress={goFocus} />
          </ScheduleRow>

          <ScheduleRow time="02:00 PM">
            <SimpleBlock
              meta="Design Review • 45m"
              status="Ready"
              statusTone="ready"
              title="Client A Sprint Signoff"
              onPress={goFocus}
            />
          </ScheduleRow>

          <ScheduleRow time="03:30 PM">
            <SimpleBlock
              meta="Client A → Ops B • 30m"
              status="Draft"
              statusTone="draft"
              title="Review Cross-Workspace Recipe trigger"
              onPress={goFocus}
            />
          </ScheduleRow>

          <AxisRow time="05:00 PM" label="Wrap up" />
        </View>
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
            <Text style={styles.nowPillText}>11:18</Text>
          </View>
        ) : null}
      </View>
      <View style={styles.blockArea}>{children}</View>
    </View>
  );
}

function AxisRow({ time, label }) {
  return (
    <View style={styles.axisRow}>
      <View style={styles.timeGutter}>
        <Text style={styles.timeLabel}>{time}</Text>
      </View>
      <View style={styles.axisLineWrap}>
        <View style={styles.axisLine} />
        {label ? <Text style={styles.axisLabel}>{label}</Text> : null}
      </View>
    </View>
  );
}

function MeetingBlock({ onPress }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Product Design Sync"
      onPress={onPress}
      style={({ pressed }) => [
        styles.block,
        styles.meetingBlock,
        pressed && styles.blockPressed,
      ]}
    >
      <View style={styles.blockTopRow}>
        <View style={styles.meetingPill}>
          <VideoGlyph color={colors.onTertiaryFixed} size={11} />
          <Text style={styles.meetingPillText}>Google Meet • 45m</Text>
        </View>
        <View style={styles.joinedPill}>
          <Text style={styles.joinedPillText}>Joined</Text>
        </View>
      </View>

      <Text style={styles.meetingTitle}>Product Design Sync</Text>
      <Text style={styles.meetingTime}>09:30 AM – 10:15 AM</Text>

      <View style={styles.blockFooter}>
        <AvatarStack
          people={['M', 'L', 'C']}
          extra={2}
          ring={colors.onTertiaryFixed}
        />
        <ArrowRightGlyph color={colors.onTertiaryFixed} size={16} />
      </View>
    </Pressable>
  );
}

function UrgentBlock({ onPress }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Draft high-fidelity mobile shells for Tickit"
      onPress={onPress}
      style={({ pressed }) => [
        styles.block,
        styles.urgentBlock,
        pressed && styles.blockPressed,
      ]}
    >
      <View style={styles.blockTopRow}>
        <View style={styles.urgentPill}>
          <View style={styles.urgentDot} />
          <Text style={styles.urgentPillText}>URGENT FOCUS</Text>
        </View>
        <Text style={styles.urgentAlloc}>1h 30m allocated</Text>
      </View>

      <Text style={styles.urgentTitle}>
        Draft high-fidelity mobile shells for Tickit
      </Text>
      <Text style={styles.urgentTime}>11:00 AM – 12:30 PM • Deep Work</Text>

      <View style={styles.blockFooter}>
        <View style={styles.urgentMeta}>
          <BoltGlyph color={colors.onPrimaryFixed} size={14} />
          <Text style={styles.urgentMetaText}>Active Pomodoro Session</Text>
        </View>
        <View style={styles.playCircle}>
          <Text style={styles.playGlyph}>{'▶'}</Text>
        </View>
      </View>
    </Pressable>
  );
}

function BreakBlock({ onPress }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Lunch and Recharge"
      onPress={onPress}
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
        <Text style={styles.breakTitle}>Lunch &amp; Recharge</Text>
        <Text style={styles.breakSub}>12:30 PM • 45m rest block</Text>
      </View>
      <View style={styles.breakPill}>
        <Text style={styles.breakPillText}>Break</Text>
      </View>
    </Pressable>
  );
}

function SimpleBlock({ meta, status, statusTone, title, onPress }) {
  const isReady = statusTone === 'ready';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={onPress}
      style={({ pressed }) => [
        styles.block,
        styles.simpleBlock,
        pressed && styles.blockPressed,
      ]}
    >
      <View style={styles.blockTopRow}>
        <Text style={styles.simpleMeta} numberOfLines={1}>
          {meta}
        </Text>
        <View
          style={[
            styles.simpleStatus,
            isReady ? styles.readyPill : styles.draftPill,
          ]}
        >
          <Text
            style={[
              styles.simpleStatusText,
              isReady ? styles.readyText : styles.draftText,
            ]}
          >
            {status}
          </Text>
        </View>
      </View>

      <View style={styles.simpleTitleRow}>
        <Text style={styles.simpleTitle} numberOfLines={2}>
          {title}
        </Text>
        <ChevronGlyph direction="right" color={colors.secondary} size={14} />
      </View>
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
  weekStrip: {
    marginBottom: spacing.md,
  },

  /* Status */
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
  statusMeta: {
    ...type.bodySm,
    color: colors.secondary,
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
    width: 58,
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
    fontWeight: '800',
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
    fontWeight: '800',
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

  /* Axis marker */
  axisRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  axisLineWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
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
    fontWeight: '700',
    color: colors.onTertiaryFixed,
  },
  joinedPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: radii.pill,
    backgroundColor: colors.tertiary,
  },
  joinedPillText: {
    fontSize: 9,
    fontWeight: '700',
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
    fontWeight: '800',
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

  /* Current time marker */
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
    fontWeight: '700',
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
    backgroundColor: colors.tertiaryFixed,
  },
  draftPill: {
    backgroundColor: colors.surfaceContainer,
  },
  simpleStatusText: {
    fontSize: 9,
    fontWeight: '700',
  },
  readyText: {
    color: colors.onTertiaryFixed,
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
    fontWeight: '800',
    color: 'rgba(26,27,34,0.75)',
  },
  stackAvatarExtraText: {
    fontSize: 9,
    fontWeight: '800',
    color: colors.onTertiaryFixed,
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
