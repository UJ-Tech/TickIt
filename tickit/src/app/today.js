import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  ArrowRightGlyph,
  BoltGlyph,
  CalendarIcon,
  CheckGlyph,
  ChevronGlyph,
  FlameGlyph,
  MoonGlyph,
  VideoGlyph,
  WarmBottomBar,
  WarmHeader,
  WeekStrip,
} from '../components/warm';
import { colors, radii, shadows, spacing, type } from '../theme/tokens';

const STATS = [
  { key: 'priority', label: 'Priority', value: '2 Urgent' },
  { key: 'deep', label: 'Deep Work', value: '3h 45m' },
  { key: 'done', label: 'On Track', value: '62% Done', progress: '62%' },
];

const TASKS = [
  {
    id: 'design-sync',
    variant: 'tertiary',
    time: '09:30 AM',
    meta: 'Google Meet • 45m',
    title: 'Product Design Sync',
    description:
      'Reviewing design tokens, core layout alignment, and sprint commitments.',
    people: ['M', 'L', 'C'],
    extraPeople: 3,
  },
  {
    id: 'draft-shells',
    variant: 'primary',
    time: '11:00 AM',
    badge: 'Urgent Focus',
    title: 'Draft high-fidelity mobile shells for Tickit',
    description: 'Deep Work Engine • 1h 30m allocated block',
    action: 'Mark Done',
    people: ['S', 'D'],
  },
  {
    id: 'client-signoff',
    variant: 'light',
    time: '02:00 PM',
    meta: 'Design Review • 45m',
    title: 'Client A Sprint Signoff',
    description:
      'Presenting completed navigation architecture and live interactive prototypes.',
    status: 'Ready',
    footer: 'Deck Prepared',
  },
  {
    id: 'recipe-trigger',
    variant: 'light',
    time: '03:30 PM',
    meta: 'Client A → Ops B • 30m',
    title: 'Review Cross-Workspace Recipe trigger',
    description:
      'Verify webhook automations between workspace dispatch and developer boards.',
    status: 'Draft',
    footer: 'Tickit System Guidelines',
  },
];

export default function TodayScreen() {
  const insets = useSafeAreaInsets();
  const [activeDay, setActiveDay] = useState('tue');
  const [doneIds, setDoneIds] = useState({});
  const [wontFitOpen, setWontFitOpen] = useState(true);
  const [focusRunning, setFocusRunning] = useState(true);

  const toggleDone = (id) =>
    setDoneIds((prev) => ({ ...prev, [id]: !prev[id] }));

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

        <View style={styles.hero}>
          <View style={styles.monthPill}>
            <CalendarIcon color={colors.primary} size={13} />
            <Text style={styles.monthText}>October 2024</Text>
          </View>

          <Text style={styles.heroDate}>24</Text>
          <Text style={styles.heroDay}>Tuesday</Text>
          <Text style={styles.heroSub}>Sprint Week 4</Text>

          <View style={styles.streakPill}>
            <FlameGlyph size={11} />
            <Text style={styles.streakText}>14-day streak</Text>
          </View>

          <View style={styles.summaryPill}>
            <View style={styles.summaryDot} />
            <Text style={styles.summaryStrong}>8 tasks aligned</Text>
            <Text style={styles.summaryDivider}>•</Text>
            <Text style={styles.summaryMuted}>3 completed</Text>
          </View>

          <WeekStrip
            activeKey={activeDay}
            onSelect={setActiveDay}
            style={styles.weekStrip}
          />
        </View>

        <View style={styles.statsRow}>
          {STATS.map((stat) => (
            <View key={stat.key} style={styles.statCard}>
              <View style={styles.statTop}>
                {stat.key === 'done' ? (
                  <View style={styles.statBadge}>
                    <Text style={styles.statBadgeText}>On Track</Text>
                  </View>
                ) : (
                  <Text style={styles.statLabel}>{stat.label}</Text>
                )}
                {stat.key === 'priority' ? <View style={styles.statDot} /> : null}
                {stat.key === 'deep' ? (
                  <Text style={styles.statClock}>{'◔'}</Text>
                ) : null}
              </View>
              <Text style={styles.statValue}>{stat.value}</Text>
              {stat.key === 'done' ? (
                <View style={styles.progressTrack}>
                  <View style={[styles.progressFill, { width: stat.progress }]} />
                </View>
              ) : null}
            </View>
          ))}
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Today’s Timeline</Text>
            <View style={styles.sectionHint}>
              <Text style={styles.sectionHintText}>Swipe to act</Text>
            </View>
          </View>

          <View style={styles.taskStack}>
            {TASKS.map((task) => (
              <TodayTaskCard
                key={task.id}
                task={task}
                done={Boolean(doneIds[task.id])}
                onToggleDone={toggleDone}
              />
            ))}
          </View>
        </View>

        <WontFitCard
          open={wontFitOpen}
          onToggle={() => setWontFitOpen((prev) => !prev)}
        />
      </ScrollView>

      <View
        style={[
          styles.bottomWrap,
          { paddingBottom: Math.max(insets.bottom, 12) },
        ]}
        pointerEvents="box-none"
      >
        <WarmBottomBar
          active="Today"
          running={focusRunning}
          onToggle={() => setFocusRunning((prev) => !prev)}
        />
      </View>
    </View>
  );
}

function TodayTaskCard({ task, done, onToggleDone }) {
  const router = useRouter();
  const palette = PALETTES[task.variant];
  const isTertiary = task.variant === 'tertiary';
  const isPrimary = task.variant === 'primary';
  const isLight = task.variant === 'light';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={task.title}
      onPress={() => router.push('/task-focus')}
      style={({ pressed }) => [
        styles.taskCard,
        palette.card,
        pressed && styles.cardPressed,
      ]}
    >
      <View style={styles.taskTopRow}>
        <View style={styles.taskMetaGroup}>
          <View style={[styles.timePill, palette.timePill]}>
            <Text style={[styles.timePillText, palette.timeText]}>
              {task.time}
            </Text>
          </View>

          {task.badge ? (
            <View style={styles.focusBadge}>
              <Text style={styles.focusBadgeText}>{task.badge}</Text>
            </View>
          ) : null}

          {task.meta ? (
            <Text
              style={[styles.taskMeta, palette.meta]}
              numberOfLines={1}
            >
              {task.meta}
            </Text>
          ) : null}
        </View>

        {task.status ? (
          <View
            style={[
              styles.statusPill,
              palette.status,
              isLight && task.status === 'Ready' && styles.statusReady,
            ]}
          >
            <Text
              style={[
                styles.statusText,
                palette.statusText,
                isLight && task.status === 'Ready' && styles.statusTextReady,
              ]}
            >
              {task.status}
            </Text>
          </View>
        ) : (
          <View
            style={[
              styles.iconBubble,
              isTertiary && styles.iconBubbleOnTertiary,
              isPrimary && styles.iconBubbleOnPrimary,
            ]}
          >
            {isTertiary ? (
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
          done && styles.taskDone,
        ]}
        numberOfLines={2}
      >
        {task.title}
      </Text>
      <Text
        style={[styles.taskDescription, palette.description]}
        numberOfLines={2}
      >
        {task.description}
      </Text>

      <View style={[styles.taskFooter, palette.footer]}>
        <View style={styles.footerLeft}>
          {task.people ? (
            <AvatarStack
              people={task.people}
              extra={task.extraPeople}
              tone={task.variant}
            />
          ) : (
            <Text style={[styles.footerLabel, palette.footerLabel]}>
              {task.footer}
            </Text>
          )}
        </View>

        <View style={styles.footerRight}>
          {isTertiary ? (
            <View style={styles.joinedWrap}>
              <Text style={styles.joinedText}>Joined</Text>
              <View style={styles.joinedDot} />
            </View>
          ) : null}

          {task.action ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={done ? 'Mark as not done' : 'Mark done'}
              onPress={(event) => {
                event?.stopPropagation?.();
                onToggleDone(task.id);
              }}
              style={({ pressed }) => [
                styles.doneBtn,
                done && styles.doneBtnActive,
                pressed && styles.doneBtnPressed,
              ]}
            >
              <Text style={styles.doneBtnText}>
                {done ? 'Done' : task.action}
              </Text>
              <CheckGlyph color={colors.onPrimaryFixed} size={12} />
            </Pressable>
          ) : null}

          {isLight ? <ArrowRightGlyph color={colors.secondary} size={16} /> : null}
        </View>
      </View>
    </Pressable>
  );
}

function AvatarStack({ people, extra, tone }) {
  const ring = tone === 'tertiary' ? colors.tertiary : colors.primaryContainer;
  const tints = ['#f9c98a', '#a7e8cc', '#cdbff5', '#ffd6a5'];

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

function WontFitCard({ open, onToggle }) {
  return (
    <View style={styles.wontFit}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Won’t Fit Today"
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
            <Text style={styles.wontFitTitle}>Won’t Fit Today</Text>
            <Text style={styles.wontFitSub}>
              2 items gently moved to tomorrow
            </Text>
          </View>
        </View>

        <View style={styles.wontFitActions}>
          <View style={styles.protectedPill}>
            <Text style={styles.protectedText}>Protected</Text>
          </View>
          <View style={open && styles.chevronOpen}>
            <ChevronGlyph direction="down" color={colors.secondary} size={11} />
          </View>
        </View>
      </Pressable>

      {open ? (
        <View style={styles.wontFitBody}>
          {[
            'Archive Q3 retrospective notes',
            'Update Figma community token repo',
          ].map((item) => (
            <View key={item} style={styles.wontFitRow}>
              <View style={styles.wontFitRowLeft}>
                <View style={styles.wontFitDot} />
                <Text style={styles.wontFitRowText}>{item}</Text>
              </View>
              <Text style={styles.wontFitWhen}>Tomorrow</Text>
            </View>
          ))}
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
    marginBottom: spacing.xxl,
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
  heroDate: {
    ...type.display,
    lineHeight: 42,
  },
  heroDay: {
    ...type.hero,
    marginTop: 2,
  },
  heroSub: {
    ...type.bodySm,
    color: colors.secondary,
    marginTop: 2,
  },
  streakPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radii.pill,
    backgroundColor: colors.amberSoft,
    borderWidth: 1,
    borderColor: 'rgba(245,158,11,0.3)',
    marginTop: 10,
  },
  streakText: {
    color: '#92400e',
    fontSize: 10.5,
    fontWeight: '700',
  },
  summaryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.lg,
    paddingVertical: 7,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
    marginTop: 14,
    ...shadows.chip,
  },
  summaryDot: {
    width: 7,
    height: 7,
    borderRadius: radii.pill,
    backgroundColor: colors.primaryContainer,
  },
  summaryStrong: {
    fontSize: 11.5,
    fontWeight: '600',
    color: colors.onSurface,
  },
  summaryDivider: {
    color: 'rgba(95,94,97,0.4)',
    fontSize: 11,
  },
  summaryMuted: {
    fontSize: 11.5,
    fontWeight: '500',
    color: colors.secondary,
  },
  weekStrip: {
    marginTop: spacing.xl,
  },

  /* Stats */
  statsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: spacing.xxl,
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
    marginBottom: 5,
    minHeight: 16,
  },
  statLabel: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: colors.secondary,
  },
  statDot: {
    width: 7,
    height: 7,
    borderRadius: radii.pill,
    backgroundColor: colors.primaryContainer,
  },
  statClock: {
    fontSize: 12,
    color: colors.primaryContainer,
  },
  statBadge: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: radii.pill,
    backgroundColor: colors.emeraldSoft,
  },
  statBadgeText: {
    fontSize: 8.5,
    fontWeight: '700',
    color: colors.emerald,
  },
  statValue: {
    fontSize: 14.5,
    fontWeight: '800',
    letterSpacing: -0.3,
    color: colors.onSurface,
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
  },
  sectionTitle: {
    ...type.headlineSm,
  },
  sectionHint: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainer,
  },
  sectionHintText: {
    ...type.labelSm,
    color: colors.secondary,
    letterSpacing: 0.3,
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
    fontWeight: '700',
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
    fontWeight: '800',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    color: colors.primaryContainer,
  },
  taskMeta: {
    fontSize: 11,
    fontWeight: '500',
    flexShrink: 1,
  },
  statusPill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: radii.pill,
  },
  statusOnTertiary: {
    backgroundColor: colors.tertiary,
  },
  statusReady: {
    backgroundColor: colors.emeraldSoft,
  },
  statusDraft: {
    backgroundColor: colors.surfaceContainer,
  },
  statusOnPrimary: {
    backgroundColor: colors.inkOnAmberLine,
  },
  statusText: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.3,
    textTransform: 'uppercase',
  },
  statusTextOnTertiary: {
    color: colors.onTertiary,
  },
  statusTextReady: {
    color: colors.emerald,
  },
  statusTextDraft: {
    color: colors.onSecondaryContainer,
  },
  statusTextOnPrimary: {
    color: colors.onPrimaryFixed,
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
    fontWeight: '600',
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
    fontWeight: '800',
    color: 'rgba(26,27,34,0.75)',
  },
  stackAvatarExtraText: {
    fontSize: 8.5,
    fontWeight: '800',
    color: colors.onTertiary,
  },
  joinedWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  joinedText: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.tertiaryFixed,
  },
  joinedDot: {
    width: 6,
    height: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.tertiaryFixed,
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
  doneBtnActive: {
    backgroundColor: colors.onPrimaryFixed,
  },
  doneBtnPressed: {
    transform: [{ scale: 0.96 }],
  },
  doneBtnText: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.onPrimaryFixed,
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
    fontWeight: '700',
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
    fontWeight: '600',
    color: colors.onSurface,
    flexShrink: 1,
  },
  wontFitWhen: {
    fontSize: 10,
    fontWeight: '700',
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
    status: styles.statusDraft,
    statusText: styles.statusTextDraft,
  },
};
