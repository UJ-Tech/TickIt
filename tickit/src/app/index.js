import { useEffect, useMemo, useState } from 'react';
import {
  Animated,
  Easing,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import * as Linking from 'expo-linking';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';
import { colors, radius, spacing, typography } from '../theme';
import {
  isPasswordRecoveryUrl,
  setPendingRecoveryLink,
} from '../utils/passwordReset';

const THUMB_SIZE = 46;
const TRACK_PADDING = 6;

const RING_SIZE = 116;
const RING_STROKE = 7;
const RING_RADIUS = (RING_SIZE - RING_STROKE) / 2;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;
const RING_PROGRESS = 0.68;

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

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
    outputRange: [0, 0.9],
    extrapolate: 'clamp',
  });

  return (
    <View
      style={styles.sliderTrack}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel="Slide to begin"
      accessibilityHint="Drag the flame to the right to continue"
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
        Slide to begin
      </Animated.Text>

      <Ionicons
        name="chevron-forward"
        size={18}
        color={colors.primaryLight}
        style={styles.sliderHintIcon}
      />

      <Animated.View
        {...panResponder.panHandlers}
        style={[styles.sliderThumb, { transform: [{ translateX: slideX }] }]}
      >
        <Ionicons name="flame" size={20} color={colors.dark} />
      </Animated.View>
    </View>
  );
}

export default function SplashScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [entrance] = useState(() => new Animated.Value(0));
  const [previewIn] = useState(() => new Animated.Value(0));
  const [pulse] = useState(() => new Animated.Value(1));
  const [ring] = useState(() => new Animated.Value(0));

  // A recovery email falls back to the Supabase Site URL when the app redirect
  // is not allowlisted, so the link can land here instead of on
  // `/reset-password`. Hand it over rather than showing the landing page.
  useEffect(() => {
    let active = true;

    async function forwardRecoveryLink() {
      const url =
        Platform.OS === 'web'
          ? globalThis.location?.href || ''
          : (await Linking.getInitialURL()) || '';

      if (!isPasswordRecoveryUrl(url)) return;

      setPendingRecoveryLink(url);
      if (Platform.OS === 'web') {
        globalThis.history?.replaceState?.(null, '', '/reset-password');
      }
      if (active) router.replace('/reset-password');
    }

    forwardRecoveryLink();

    return () => {
      active = false;
    };
  }, [router]);

  useEffect(() => {
    Animated.parallel([
      Animated.timing(entrance, {
        toValue: 1,
        duration: 520,
        useNativeDriver: false,
      }),
      Animated.timing(previewIn, {
        toValue: 1,
        duration: 560,
        delay: 140,
        useNativeDriver: false,
      }),
    ]).start();
  }, [entrance, previewIn]);

  // Draw the session ring once, the way a timer fills.
  useEffect(() => {
    Animated.timing(ring, {
      toValue: 1,
      duration: 1200,
      delay: 260,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [ring]);

  // A single, quiet breathing dot — the only looping motion on the screen.
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 0.35,
          duration: 900,
          useNativeDriver: false,
        }),
        Animated.timing(pulse, {
          toValue: 1,
          duration: 900,
          useNativeDriver: false,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  const heroLift = entrance.interpolate({
    inputRange: [0, 1],
    outputRange: [12, 0],
  });

  const previewLift = previewIn.interpolate({
    inputRange: [0, 1],
    outputRange: [18, 0],
  });

  const ringOffset = ring.interpolate({
    inputRange: [0, 1],
    outputRange: [
      RING_CIRCUMFERENCE,
      RING_CIRCUMFERENCE * (1 - RING_PROGRESS),
    ],
  });

  const goToSignIn = () => router.push('/sign-in');

  return (
    <View style={styles.safe}>
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: insets.top + spacing.sm,
            paddingBottom: Math.max(insets.bottom, spacing.md) + spacing.md,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.container}>
          <View style={styles.header}>
            <View style={styles.brandRow}>
              <View style={styles.logoWrap}>
                <View style={styles.logoSquare}>
                  <Ionicons name="timer-outline" size={22} color={colors.card} />
                </View>
                <View style={styles.logoCheck}>
                  <Ionicons name="checkmark" size={10} color={colors.card} />
                </View>
              </View>

              <View style={styles.brandCopy}>
                <Text style={styles.brandName}>Tickit</Text>
                <Text style={styles.brandTagline}>
                  Intentional productivity
                </Text>
              </View>
            </View>

            <Pressable
              onPress={goToSignIn}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Skip to sign in"
              style={({ pressed }) => [styles.skipBtn, pressed && styles.pressed]}
            >
              <Text style={styles.skipText}>Skip</Text>
              <Ionicons
                name="arrow-forward"
                size={14}
                color={colors.textMuted}
              />
            </Pressable>
          </View>

          <Animated.View
            style={[styles.hero, { transform: [{ translateY: heroLift }] }]}
          >
            <View style={styles.eyebrowPill}>
              <View style={styles.eyebrowDot} />
              <Text style={styles.eyebrowText}>ONE BLOCK AT A TIME</Text>
            </View>

            <Text style={styles.headline}>
              Focus feels better{'\n'}
              when it&apos;s this simple.
            </Text>

            <Text style={styles.subtitle}>
              One timer, one task, one honest block of deep work.
            </Text>
          </Animated.View>

          <Animated.View
            pointerEvents="none"
            style={[styles.preview, { transform: [{ translateY: previewLift }] }]}
          >
            <View style={styles.previewTop}>
              <View style={styles.sessionPill}>
                <Animated.View style={[styles.sessionDot, { opacity: pulse }]} />
                <Text style={styles.sessionText}>FOCUS SESSION</Text>
              </View>
              <Text style={styles.sessionEnds}>68% done</Text>
            </View>

            <View style={styles.previewBody}>
              <View style={styles.ringWrap}>
                <Svg width={RING_SIZE} height={RING_SIZE}>
                  <Circle
                    cx={RING_SIZE / 2}
                    cy={RING_SIZE / 2}
                    r={RING_RADIUS}
                    stroke="rgba(255, 255, 255, 0.14)"
                    strokeWidth={RING_STROKE}
                    fill="none"
                  />
                  <AnimatedCircle
                    cx={RING_SIZE / 2}
                    cy={RING_SIZE / 2}
                    r={RING_RADIUS}
                    stroke={colors.primary}
                    strokeWidth={RING_STROKE}
                    strokeLinecap="round"
                    fill="none"
                    strokeDasharray={`${RING_CIRCUMFERENCE} ${RING_CIRCUMFERENCE}`}
                    strokeDashoffset={ringOffset}
                    transform={`rotate(-90 ${RING_SIZE / 2} ${RING_SIZE / 2})`}
                  />
                </Svg>

                <View style={styles.ringCenter}>
                  <Text style={styles.previewTimer}>24:18</Text>
                </View>
              </View>

              <View style={styles.previewCopy}>
                <Text style={styles.previewTitle}>
                  Draft high-fidelity mobile shells
                </Text>
                <Text style={styles.previewCaption}>
                  {Math.round(RING_PROGRESS * 100)}% of this block complete
                </Text>
                <Text style={styles.previewCaption}>
                  Session ends at 11:30
                </Text>
              </View>
            </View>
          </Animated.View>

          <View style={styles.actions}>
            <SlideToStart onComplete={goToSignIn} />

            <View style={styles.signinRow}>
              <Text style={styles.signinPrompt}>Already have an account?</Text>
              <Pressable
                onPress={goToSignIn}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel="Sign in"
                style={({ pressed }) => pressed && styles.pressed}
              >
                <Text style={styles.signinLink}>Sign in</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </ScrollView>
    </View>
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
    maxWidth: 440,
    alignSelf: 'center',
    flexGrow: 1,
    paddingHorizontal: 22,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xl,
    justifyContent: 'space-between',
    gap: spacing.xxl,
  },
  pressed: {
    opacity: 0.7,
  },

  /* Header */
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  logoWrap: {
    position: 'relative',
  },
  logoSquare: {
    width: 42,
    height: 42,
    borderRadius: 13,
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
  brandCopy: {
    gap: 1,
  },
  brandName: {
    ...typography.headlineSm,
    color: colors.text,
  },
  brandTagline: {
    ...typography.bodySm,
    color: colors.textMuted,
  },
  skipBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: spacing.sm,
  },
  skipText: {
    ...typography.labelMd,
    color: colors.textMuted,
  },

  /* Hero */
  hero: {
    gap: spacing.md,
  },
  eyebrowPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: colors.cardTinted,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.full,
  },
  eyebrowDot: {
    width: 6,
    height: 6,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
  },
  eyebrowText: {
    ...typography.labelSm,
    color: colors.textMuted,
    letterSpacing: 0.8,
  },
  headline: {
    ...typography.headlineLg,
    fontSize: 32,
    lineHeight: 40,
    letterSpacing: -0.8,
    color: colors.text,
  },
  subtitle: {
    ...typography.bodyLg,
    color: colors.textMuted,
    maxWidth: 320,
  },

  /* Preview card */
  preview: {
    backgroundColor: colors.dark,
    borderRadius: radius.lg + 4,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
    gap: spacing.lg,
  },
  previewBody: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
  },
  ringWrap: {
    width: RING_SIZE,
    height: RING_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringCenter: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewCopy: {
    flex: 1,
    gap: 4,
  },
  previewTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sessionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: radius.full,
  },
  sessionDot: {
    width: 6,
    height: 6,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
  },
  sessionText: {
    ...typography.labelSm,
    color: colors.textOnDark,
    letterSpacing: 0.7,
  },
  sessionEnds: {
    ...typography.bodySm,
    color: colors.textLight,
  },
  previewTimer: {
    fontFamily: typography.headlineLg.fontFamily,
    fontSize: 25,
    lineHeight: 30,
    letterSpacing: -0.6,
    color: colors.textOnDark,
  },
  previewTitle: {
    ...typography.headlineSm,
    fontSize: 16,
    lineHeight: 22,
    color: colors.textOnDark,
  },
  previewCaption: {
    ...typography.bodySm,
    color: colors.textLight,
  },

  /* Actions */
  actions: {
    gap: spacing.md,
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
    fontSize: 15,
    color: colors.textOnDark,
  },
  sliderHintIcon: {
    position: 'absolute',
    right: 20,
    opacity: 0.6,
  },
  signinRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  signinPrompt: {
    ...typography.bodyMd,
    color: colors.textMuted,
  },
  signinLink: {
    ...typography.bodyMd,
    fontFamily: typography.labelLg.fontFamily,
    color: colors.text,
    textDecorationLine: 'underline',
    textDecorationColor: colors.primary,
  },
});
