import { useEffect, useMemo, useState } from 'react';
import {
  Animated,
  PanResponder,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, spacing, typography } from '../theme';

const SPRINT_SLIDES = [
  {
    title: 'Pomodoro Sprint',
    task: 'Landing Page Architecture',
    timer: '25:00',
    day: 'Today',
    priority: 'High',
  },
  {
    title: 'Deep Work Block',
    task: 'Draft High-Fidelity Shells',
    timer: '45:00',
    day: 'Today',
    priority: 'Focus',
  },
  {
    title: 'Team Sync Prep',
    task: 'Client A Signoff Notes',
    timer: '15:00',
    day: 'Today',
    priority: 'Medium',
  },
];

const DARK_FOCUS_SLIDES = [
  {
    badge: 'CURRENT FOCUS',
    timer: '24:18',
    title: 'Draft high-fidelity shells',
    meta: '11:00 AM · 1h 30m · Deep work',
    progress: 68,
  },
  {
    badge: 'TEAM STUDIO',
    timer: '18:45',
    title: 'API contract walkthrough',
    meta: '12:30 PM · 45m · Live sync',
    progress: 40,
  },
  {
    badge: 'SOLO FLOW',
    timer: '09:12',
    title: 'Polish onboarding tokens',
    meta: '02:00 PM · 30m · Quiet block',
    progress: 88,
  },
];

const THUMB_SIZE = 44;
const TRACK_PADDING = 8;

function SlideToStart({ onComplete }) {
  const [slideX] = useState(() => new Animated.Value(0));
  const [trackWidth, setTrackWidth] = useState(260);

  const maxSlide = Math.max(1, trackWidth - THUMB_SIZE - TRACK_PADDING * 2);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderMove: (_, gesture) => {
          const clamped = Math.max(0, Math.min(gesture.dx, maxSlide));
          slideX.setValue(clamped);
        },
        onPanResponderRelease: (_, gesture) => {
          if (gesture.dx >= maxSlide * 0.65) {
            Animated.timing(slideX, {
              toValue: maxSlide,
              duration: 160,
              useNativeDriver: false,
            }).start(() => {
              onComplete();
              setTimeout(() => slideX.setValue(0), 400);
            });
          } else {
            Animated.spring(slideX, {
              toValue: 0,
              useNativeDriver: false,
              bounciness: 6,
            }).start();
          }
        },
      }),
    [slideX, maxSlide, onComplete]
  );

  const labelOpacity = slideX.interpolate({
    inputRange: [0, maxSlide * 0.55],
    outputRange: [1, 0],
    extrapolate: 'clamp',
  });

  const fillWidth = slideX.interpolate({
    inputRange: [0, maxSlide],
    outputRange: [THUMB_SIZE + TRACK_PADDING * 2, trackWidth],
    extrapolate: 'clamp',
  });

  const fillOpacity = slideX.interpolate({
    inputRange: [0, maxSlide],
    outputRange: [0.15, 0.92],
    extrapolate: 'clamp',
  });

  return (
    <View
      style={styles.sliderTrack}
      onLayout={(e) => {
        setTrackWidth(e.nativeEvent.layout.width);
      }}
    >
      <Animated.View
        pointerEvents="none"
        style={[
          styles.sliderFill,
          {
            width: fillWidth,
            opacity: fillOpacity,
          },
        ]}
      />

      <Animated.Text
        selectable={false}
        style={[styles.sliderLabel, { opacity: labelOpacity }]}
      >
        Slide to Get Started
      </Animated.Text>

      <Ionicons
        name="chevron-forward"
        size={18}
        color={colors.primaryLight}
        style={styles.sliderHintIcon}
      />

      <Animated.View
        {...panResponder.panHandlers}
        style={[
          styles.sliderThumb,
          { transform: [{ translateX: slideX }] },
        ]}
      >
        <Ionicons name="flame-outline" size={20} color={colors.dark} />
      </Animated.View>
    </View>
  );
}

export default function SplashScreen() {
  const router = useRouter();
  const [slideIndex, setSlideIndex] = useState(0);
  const [darkIndex, setDarkIndex] = useState(0);

  const [pulseAnim] = useState(() => new Animated.Value(1));
  const [sprintFade] = useState(() => new Animated.Value(1));
  const [sprintLift] = useState(() => new Animated.Value(0));

  const [timelineFade] = useState(() => new Animated.Value(0));
  const [timelineLift] = useState(() => new Animated.Value(18));
  const [badgeFloat] = useState(() => new Animated.Value(0));
  const [progressAnim] = useState(() => new Animated.Value(0));

  const [darkFade] = useState(() => new Animated.Value(1));
  const [darkLift] = useState(() => new Animated.Value(0));
  const [playScale] = useState(() => new Animated.Value(1));

  // Entrance + initial progress bar fill for the Timeline card
  useEffect(() => {
    Animated.parallel([
      Animated.timing(timelineFade, {
        toValue: 1,
        duration: 500,
        useNativeDriver: false,
      }),
      Animated.timing(timelineLift, {
        toValue: 0,
        duration: 500,
        useNativeDriver: false,
      }),
      Animated.timing(progressAnim, {
        toValue: DARK_FOCUS_SLIDES[0].progress,
        duration: 900,
        useNativeDriver: false,
      }),
    ]).start();
  }, [timelineFade, timelineLift, progressAnim]);

  // Subtle floating motion for the 2 urgent & Offline safe badges
  useEffect(() => {
    const floatLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(badgeFloat, {
          toValue: -4,
          duration: 1400,
          useNativeDriver: false,
        }),
        Animated.timing(badgeFloat, {
          toValue: 0,
          duration: 1400,
          useNativeDriver: false,
        }),
      ])
    );
    floatLoop.start();
    return () => floatLoop.stop();
  }, [badgeFloat]);

  // Continuous pulse on the FOCUS MODE dot
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 0.35,
          duration: 800,
          useNativeDriver: false,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 800,
          useNativeDriver: false,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulseAnim]);

  // Auto-cycle Pomodoro Sprint content every 3.5 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      Animated.parallel([
        Animated.timing(sprintFade, {
          toValue: 0,
          duration: 220,
          useNativeDriver: false,
        }),
        Animated.timing(sprintLift, {
          toValue: -8,
          duration: 220,
          useNativeDriver: false,
        }),
      ]).start(() => {
        setSlideIndex((prev) => (prev + 1) % SPRINT_SLIDES.length);
        sprintLift.setValue(8);
        Animated.parallel([
          Animated.timing(sprintFade, {
            toValue: 1,
            duration: 260,
            useNativeDriver: false,
          }),
          Animated.timing(sprintLift, {
            toValue: 0,
            duration: 260,
            useNativeDriver: false,
          }),
        ]).start();
      });
    }, 3500);

    return () => clearInterval(interval);
  }, [sprintFade, sprintLift]);

  // Auto-cycle black Focus card every 4.2 seconds + animate progress bar
  useEffect(() => {
    const interval = setInterval(() => {
      Animated.parallel([
        Animated.timing(darkFade, {
          toValue: 0,
          duration: 220,
          useNativeDriver: false,
        }),
        Animated.timing(darkLift, {
          toValue: -8,
          duration: 220,
          useNativeDriver: false,
        }),
      ]).start(() => {
        setDarkIndex((prev) => {
          const next = (prev + 1) % DARK_FOCUS_SLIDES.length;
          Animated.timing(progressAnim, {
            toValue: DARK_FOCUS_SLIDES[next].progress,
            duration: 500,
            useNativeDriver: false,
          }).start();
          return next;
        });

        darkLift.setValue(8);
        Animated.parallel([
          Animated.timing(darkFade, {
            toValue: 1,
            duration: 260,
            useNativeDriver: false,
          }),
          Animated.timing(darkLift, {
            toValue: 0,
            duration: 260,
            useNativeDriver: false,
          }),
        ]).start();
      });
    }, 4200);

    return () => clearInterval(interval);
  }, [darkFade, darkLift, progressAnim]);

  // Subtle pulse on the amber play button
  useEffect(() => {
    const playLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(playScale, {
          toValue: 1.12,
          duration: 900,
          useNativeDriver: false,
        }),
        Animated.timing(playScale, {
          toValue: 1,
          duration: 900,
          useNativeDriver: false,
        }),
      ])
    );
    playLoop.start();
    return () => playLoop.stop();
  }, [playScale]);

  const activeSprint = SPRINT_SLIDES[slideIndex];
  const activeDarkFocus = DARK_FOCUS_SLIDES[darkIndex];
  const progressWidth = progressAnim.interpolate({
    inputRange: [0, 100],
    outputRange: ['0%', '100%'],
  });

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.container}>
          {/* Top Bar */}
          <View style={styles.header}>
            <View style={styles.brandRow}>
              <View style={styles.logoWrap}>
                <View style={styles.logoSquare}>
                  <Ionicons name="timer-outline" size={24} color={colors.card} />
                </View>
                <View style={styles.logoCheck}>
                  <Ionicons name="checkmark" size={10} color={colors.card} />
                </View>
              </View>

              <View>
                <Text style={styles.brandName}>Tickit</Text>
                <Text style={styles.brandTagline}>Intentional productivity &amp; rhythm</Text>
              </View>
            </View>

            <Pressable
              onPress={() => router.push('/sign-in')}
              hitSlop={8}
              style={({ pressed }) => [styles.skipPill, pressed && styles.pressed]}
            >
              <Text style={styles.skipText}>Skip</Text>
              <Ionicons name="arrow-forward" size={14} color={colors.text} />
            </Pressable>
          </View>

          {/* Hero */}
          <View style={styles.hero}>
            <Text style={styles.headline}>
              Stay Focused,{'\n'}
              <Text style={styles.headlineAccent}>One Pomodoro</Text> at a Time.
            </Text>

            <Text style={styles.subtitle}>
              Flow effortlessly through deep work sessions and restful intervals without distraction.
            </Text>
          </View>

          {/* Main Pomodoro Sprint Card */}
          <View style={styles.sprintCard}>
            <View style={styles.sprintTopRow}>
              <View style={styles.focusModePill}>
                <Animated.View style={[styles.focusModeDot, { opacity: pulseAnim }]} />
                <Text style={styles.focusModeText}>FOCUS MODE</Text>
              </View>

              <Pressable
                onPress={() => router.push('/sign-in')}
                hitSlop={8}
                style={styles.expandBtn}
              >
                <Ionicons
                  name="arrow-up-outline"
                  size={16}
                  color={colors.text}
                  style={styles.diagonalArrow}
                />
              </Pressable>
            </View>

            <Animated.View
              style={{
                opacity: sprintFade,
                transform: [{ translateY: sprintLift }],
                gap: spacing.md,
              }}
            >
              <View style={styles.sprintMiddleRow}>
                <View style={styles.sprintTextWrap}>
                  <Text style={styles.sprintTitle}>{activeSprint.title}</Text>
                  <Text style={styles.sprintSubtitle}>{activeSprint.task}</Text>
                </View>

                <View style={styles.timerPill}>
                  <Text style={styles.timerText}>{activeSprint.timer}</Text>
                </View>
              </View>

              <View style={styles.sprintBottomRow}>
                <View style={styles.tagRow}>
                  <View style={styles.metaPill}>
                    <Ionicons name="calendar-outline" size={12} color={colors.textMuted} />
                    <Text style={styles.metaPillText}>{activeSprint.day}</Text>
                  </View>

                  <View style={styles.metaPill}>
                    <Ionicons name="flash-outline" size={12} color={colors.textMuted} />
                    <Text style={styles.metaPillText}>{activeSprint.priority}</Text>
                  </View>
                </View>

                <View style={styles.avatarGroup}>
                  <View style={[styles.miniAvatar, { backgroundColor: '#FED7AA' }]}>
                    <Text style={styles.miniAvatarText}>M</Text>
                  </View>
                  <View
                    style={[
                      styles.miniAvatar,
                      styles.miniAvatarOverlap,
                      { backgroundColor: '#6EE7B7' },
                    ]}
                  >
                    <Text style={styles.miniAvatarText}>E</Text>
                  </View>
                  <View
                    style={[
                      styles.miniAvatar,
                      styles.miniAvatarOverlap,
                      styles.miniAvatarCount,
                    ]}
                  >
                    <Text style={styles.miniAvatarCountText}>+3</Text>
                  </View>
                </View>
              </View>
            </Animated.View>

            <View style={styles.slideDots}>
              {SPRINT_SLIDES.map((item, idx) => (
                <View
                  key={item.title}
                  style={[
                    styles.slideDot,
                    idx === slideIndex && styles.slideDotActive,
                  ]}
                />
              ))}
            </View>
          </View>

          {/* Compact Clarity Strip */}
          <View style={styles.clarityStrip}>
            <View style={styles.clarityLeft}>
              <View style={styles.clarityIconWrap}>
                <Ionicons name="sparkles-outline" size={16} color={colors.dark} />
              </View>
              <View>
                <Text style={styles.clarityStat}>4 / 6 Sessions Completed</Text>
                <Text style={styles.clarityLabel}>Daily rhythm on track</Text>
              </View>
            </View>

            <View style={styles.clarityBadge}>
              <Text style={styles.clarityBadgeText}>CLARITY</Text>
            </View>
          </View>

          {/* Animated Today Timeline Preview Card */}
          <Animated.View
            style={[
              styles.timelineCard,
              {
                opacity: timelineFade,
                transform: [{ translateY: timelineLift }],
              },
            ]}
          >
            <View style={styles.timelineHeader}>
              <View style={styles.datePill}>
                <View style={styles.dateDot} />
                <Text style={styles.dateText}>TODAY • TUE 24</Text>
              </View>

              <Text style={styles.alignedText}>
                <Text style={styles.alignedPercent}>82%</Text> aligned
              </Text>
            </View>

            {/* Morning Task */}
            <View style={styles.taskRow}>
              <Text style={styles.taskTime}>09:30</Text>
              <View style={[styles.statusDot, { backgroundColor: colors.success }]} />
              <Text style={styles.taskTitle} numberOfLines={1}>
                Product Design Sync
              </Text>
              <Ionicons name="checkmark" size={16} color={colors.success} />
            </View>

            {/* Active Dark Focus Block */}
            <View style={styles.focusCardWrap}>
              <Animated.View
                style={[
                  styles.urgentPill,
                  { transform: [{ translateY: badgeFloat }] },
                ]}
              >
                <Ionicons name="flash" size={12} color={colors.primary} />
                <Text style={styles.urgentText}>2 urgent</Text>
              </Animated.View>

              <View style={styles.focusCard}>
                <Animated.View
                  style={{
                    opacity: darkFade,
                    transform: [{ translateY: darkLift }],
                    gap: 6,
                  }}
                >
                  <View style={styles.focusTopRow}>
                    <View style={styles.focusBadge}>
                      <Text style={styles.focusBadgeText}>
                        {activeDarkFocus.badge}
                      </Text>
                    </View>
                    <Text style={styles.focusTimer}>{activeDarkFocus.timer}</Text>
                  </View>

                  <Text style={styles.focusTitle}>{activeDarkFocus.title}</Text>
                  <Text style={styles.focusMeta}>{activeDarkFocus.meta}</Text>
                </Animated.View>

                <View style={styles.focusBottomRow}>
                  <View style={styles.avatarGroup}>
                    <View style={[styles.darkAvatar, { backgroundColor: '#FED7AA' }]}>
                      <Text style={styles.miniAvatarText}>M</Text>
                    </View>
                    <View
                      style={[
                        styles.darkAvatar,
                        styles.miniAvatarOverlap,
                        { backgroundColor: '#6EE7B7' },
                      ]}
                    >
                      <Text style={styles.miniAvatarText}>E</Text>
                    </View>
                    <View
                      style={[
                        styles.darkAvatar,
                        styles.miniAvatarOverlap,
                        styles.darkAvatarCount,
                      ]}
                    >
                      <Text style={styles.miniAvatarCountText}>+2</Text>
                    </View>
                  </View>

                  <View style={styles.progressTrack}>
                    <Animated.View
                      style={[styles.progressFill, { width: progressWidth }]}
                    />
                  </View>

                  <Animated.View
                    style={[
                      styles.playCircle,
                      { transform: [{ scale: playScale }] },
                    ]}
                  >
                    <Ionicons name="play" size={12} color={colors.dark} />
                  </Animated.View>
                </View>
              </View>

              <Animated.View
                style={[
                  styles.offlinePill,
                  { transform: [{ translateY: badgeFloat }] },
                ]}
              >
                <Ionicons
                  name="shield-checkmark-outline"
                  size={13}
                  color={colors.primaryDark}
                />
                <Text style={styles.offlineText}>Offline safe</Text>
              </Animated.View>
            </View>

            {/* Afternoon Task */}
            <View style={styles.afternoonRow}>
              <Text style={styles.taskTime}>14:00</Text>
              <View style={[styles.statusDot, { backgroundColor: colors.primary }]} />
              <Text style={styles.taskTitle} numberOfLines={1}>
                Client A signoff
              </Text>
              <Ionicons name="chevron-forward" size={15} color={colors.textMuted} />
            </View>
          </Animated.View>

          {/* Bottom Actions */}
          <View style={styles.actions}>
            <SlideToStart onComplete={() => router.push('/sign-in')} />

            <View style={styles.signinRow}>
              <Text style={styles.signinPrompt}>Already have an account? </Text>
              <Pressable onPress={() => router.push('/sign-in')} hitSlop={8}>
                <Text style={styles.signinLink}>Sign in</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    flexGrow: 1,
  },
  container: {
    width: '100%',
    flexGrow: 1,
    paddingHorizontal: spacing.screen,
    paddingTop: spacing.md,
    paddingBottom: spacing.xl,
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  pressed: {
    opacity: 0.88,
    transform: [{ scale: 0.985 }],
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 4,
  },
  logoWrap: {
    position: 'relative',
  },
  logoSquare: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoCheck: {
    position: 'absolute',
    right: -3,
    bottom: -3,
    width: 18,
    height: 18,
    borderRadius: radius.full,
    backgroundColor: colors.dark,
    borderWidth: 2,
    borderColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandName: {
    ...typography.headlineSm,
    color: colors.text,
  },
  brandTagline: {
    ...typography.bodySm,
    color: colors.textMuted,
  },
  skipPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.full,
  },
  skipText: {
    ...typography.labelMd,
    color: colors.text,
  },
  hero: {
    gap: spacing.sm,
  },
  headline: {
    fontSize: 30,
    lineHeight: 36,
    fontFamily: typography.headlineLg.fontFamily,
    fontWeight: '700',
    color: colors.text,
    letterSpacing: -0.5,
  },
  headlineAccent: {
    color: colors.primary,
  },
  subtitle: {
    ...typography.bodyMd,
    color: colors.textMuted,
    lineHeight: 22,
  },
  sprintCard: {
    backgroundColor: colors.card,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md + 4,
    gap: spacing.md,
  },
  sprintTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  focusModePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.dark,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: radius.full,
  },
  focusModeDot: {
    width: 7,
    height: 7,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
  },
  focusModeText: {
    ...typography.labelSm,
    color: colors.textOnDark,
    letterSpacing: 0.5,
  },
  expandBtn: {
    width: 34,
    height: 34,
    borderRadius: radius.full,
    backgroundColor: colors.cardTinted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  diagonalArrow: {
    transform: [{ rotate: '45deg' }],
  },
  sprintMiddleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  sprintTextWrap: {
    flex: 1,
    gap: 2,
  },
  sprintTitle: {
    ...typography.headlineSm,
    color: colors.text,
  },
  sprintSubtitle: {
    ...typography.bodySm,
    color: colors.textMuted,
  },
  timerPill: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.full,
  },
  timerText: {
    ...typography.labelLg,
    color: colors.dark,
  },
  sprintBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  tagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
  },
  metaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.cardTinted,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.full,
  },
  metaPillText: {
    ...typography.labelSm,
    color: colors.textMuted,
  },
  avatarGroup: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  miniAvatar: {
    width: 26,
    height: 26,
    borderRadius: radius.full,
    borderWidth: 2,
    borderColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniAvatarOverlap: {
    marginLeft: -8,
  },
  miniAvatarText: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.dark,
  },
  miniAvatarCount: {
    backgroundColor: colors.dark,
  },
  miniAvatarCountText: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.textOnDark,
  },
  slideDots: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 5,
  },
  slideDot: {
    width: 5,
    height: 5,
    borderRadius: radius.full,
    backgroundColor: colors.border,
  },
  slideDotActive: {
    width: 16,
    backgroundColor: colors.primary,
  },
  clarityStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.primary,
    borderRadius: 20,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 4,
  },
  clarityLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 2,
  },
  clarityIconWrap: {
    width: 34,
    height: 34,
    borderRadius: radius.full,
    backgroundColor: 'rgba(255, 255, 255, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  clarityStat: {
    ...typography.labelLg,
    color: colors.dark,
  },
  clarityLabel: {
    ...typography.bodySm,
    color: colors.dark,
  },
  clarityBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.35)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.full,
  },
  clarityBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.dark,
    letterSpacing: 0.4,
  },
  timelineCard: {
    backgroundColor: colors.card,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: spacing.sm + 4,
  },
  timelineHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  datePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.cardTinted,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.full,
  },
  dateDot: {
    width: 6,
    height: 6,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
  },
  dateText: {
    ...typography.labelSm,
    color: colors.textMuted,
  },
  alignedText: {
    ...typography.bodySm,
    color: colors.textMuted,
  },
  alignedPercent: {
    ...typography.labelMd,
    color: colors.success,
  },
  taskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: 4,
  },
  taskTime: {
    ...typography.bodySm,
    color: colors.textMuted,
    width: 40,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: radius.full,
  },
  taskTitle: {
    flex: 1,
    ...typography.labelMd,
    color: colors.text,
  },
  focusCardWrap: {
    position: 'relative',
    marginTop: 6,
    marginBottom: 10,
  },
  urgentPill: {
    position: 'absolute',
    top: -12,
    left: -6,
    zIndex: 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.full,
  },
  urgentText: {
    ...typography.labelSm,
    color: colors.text,
  },
  focusCard: {
    backgroundColor: colors.dark,
    borderRadius: 18,
    paddingHorizontal: spacing.md,
    paddingTop: 22,
    paddingBottom: spacing.md,
    gap: 6,
  },
  focusTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  focusBadge: {
    backgroundColor: colors.primary,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: radius.full,
  },
  focusBadgeText: {
    ...typography.labelSm,
    color: colors.dark,
    letterSpacing: 0.4,
  },
  focusTimer: {
    ...typography.labelMd,
    color: colors.primaryLight,
  },
  focusTitle: {
    ...typography.headlineSm,
    color: colors.textOnDark,
    marginTop: 2,
  },
  focusMeta: {
    ...typography.bodySm,
    color: colors.textLight,
  },
  focusBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 2,
    marginTop: spacing.xs,
  },
  darkAvatar: {
    width: 22,
    height: 22,
    borderRadius: radius.full,
    borderWidth: 1.5,
    borderColor: colors.dark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  darkAvatarCount: {
    backgroundColor: '#374151',
  },
  progressTrack: {
    flex: 1,
    height: 4,
    borderRadius: radius.full,
    backgroundColor: '#374151',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: radius.full,
    backgroundColor: colors.primary,
  },
  playCircle: {
    width: 26,
    height: 26,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  offlinePill: {
    position: 'absolute',
    right: 8,
    bottom: -12,
    zIndex: 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.full,
  },
  offlineText: {
    ...typography.labelSm,
    color: colors.text,
  },
  afternoonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.cardTinted,
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderRadius: radius.md,
  },
  actions: {
    alignItems: 'center',
    gap: spacing.md,
    marginTop: spacing.xs,
  },
  sliderTrack: {
    width: '100%',
    height: 60,
    borderRadius: radius.full,
    backgroundColor: colors.dark,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
    overflow: 'hidden',
  },
  sliderFill: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
  },
  sliderThumb: {
    position: 'absolute',
    left: TRACK_PADDING,
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sliderLabel: {
    ...typography.labelLg,
    color: colors.textOnDark,
  },
  sliderHintIcon: {
    position: 'absolute',
    right: 20,
    opacity: 0.7,
  },
  signinRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  signinPrompt: {
    ...typography.bodyMd,
    color: colors.textMuted,
  },
  signinLink: {
    ...typography.labelLg,
    color: colors.text,
    textDecorationLine: 'underline',
    textDecorationColor: colors.primary,
  },
});