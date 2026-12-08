import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  useWindowDimensions,
} from 'react-native';
import * as Linking from 'expo-linking';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';
import { colors, radii, spacing, type } from '../theme/tokens';
import BrandLogo from '../components/warm/BrandLogo';
import {
  isPasswordRecoveryUrl,
  setPendingRecoveryLink,
} from '../utils/passwordReset';

/**
 * Onboarding carousel.
 *
 * Four icon-led pages, swiped left and right, each with a short typed headline
 * and one line of supporting copy. No page explains the whole product: the art
 * carries the idea. Skip and "I already have an account" go to sign-in.
 */
const SLIDES = [
  {
    id: 'clutter',
    icon: 'albums-outline',
    tint: '#fef3c7',
    ink: '#855300',
    title: 'Everything in one place',
    body: 'Tasks, goals and meetings, together.',
    chips: ['Design review', 'Weekly goal'],
  },
  {
    id: 'priority',
    icon: 'options-outline',
    tint: '#e7f8ef',
    ink: '#006c49',
    title: 'Priority, already sorted',
    body: 'Urgent or important — decided for you.',
    chips: ['P0 today', 'P2 later'],
  },
  {
    id: 'focus',
    icon: 'timer-outline',
    tint: '#ffddb8',
    ink: '#613b00',
    title: 'Deep work, protected',
    body: 'Schedule focus blocks that actually stick.',
    chips: ['45m focus', 'Break 5m'],
  },
  {
    id: 'team',
    icon: 'people-outline',
    tint: '#eef2ff',
    ink: '#3b4a9c',
    title: 'Build and track together',
    body: 'Assign work and watch progress live.',
    chips: ['Assign', 'Milestones'],
  },
];

const ART_SIZE = 236;
const CONTENT_PADDING = 22;
const THUMB_SIZE = 46;
const TRACK_PADDING = 6;

/** Types the active headline; inactive pages show their full title. */
function useTypewriter(text, active, speed = 58) {
  const [shown, setShown] = useState('');

  useEffect(() => {
    if (!active) return undefined;

    let index = 0;
    // Reset on the next tick rather than in the effect body, so re-entering a
    // page retypes from empty without a cascading render warning.
    const reset = setTimeout(() => setShown(''), 0);
    const timer = setInterval(() => {
      // One character at a time: two-per-tick typed the whole headline in well
      // under a second, which read as a flicker rather than a typewriter.
      index = Math.min(text.length, index + 1);
      setShown(text.slice(0, index));
      if (index >= text.length) clearInterval(timer);
    }, speed);

    return () => {
      clearTimeout(reset);
      clearInterval(timer);
    };
  }, [text, active, speed]);

  return active ? shown : text;
}

function SlideArt({ slide, rotate, compact, active }) {
  // Shorter phones (and landscape-ish windows) cannot fit the full-size art
  // between the header and the footer, and the ScrollView then clipped the top
  // of the orbit. Scale the whole illustration instead of cropping it.
  const scale = compact ? 0.8 : 1;

  // Each page's mark pops in when that page becomes active, and is reset on
  // leave so swiping back replays it.
  const [appear] = useState(() => new Animated.Value(0));

  useEffect(() => {
    appear.setValue(0);
    if (!active) return;

    Animated.spring(appear, {
      toValue: 1,
      friction: 5,
      tension: 90,
      useNativeDriver: true,
    }).start();
  }, [active, appear]);
  const artSize = Math.round(ART_SIZE * scale);
  const ringSize = artSize - 14;
  const circleSize = Math.round(118 * scale);
  const iconSize = Math.round(54 * scale);

  return (
    <View
      style={[styles.art, { width: artSize, height: artSize }]}
      accessible={false}
      pointerEvents="none"
    >
      <Animated.View
        style={[
          styles.artRing,
          { width: ringSize, height: ringSize, transform: [{ rotate }] },
        ]}
      >
        <Svg width={ringSize} height={ringSize}>
          <Circle
            cx={ringSize / 2}
            cy={ringSize / 2}
            r={ringSize / 2 - 6}
            stroke="rgba(133,83,0,0.16)"
            strokeWidth={1.5}
            strokeDasharray="3 9"
            fill="none"
          />
        </Svg>

        <View style={[styles.orbitDot, { backgroundColor: slide.ink }]} />
        <View style={[styles.orbitDot, styles.orbitDotAlt, { backgroundColor: slide.ink }]} />
        <View style={[styles.orbitDot, styles.orbitDotLow, { backgroundColor: slide.ink }]} />
      </Animated.View>

      <Animated.View
        style={[
          styles.iconCircle,
          {
            width: circleSize,
            height: circleSize,
            backgroundColor: slide.tint,
            opacity: appear,
            transform: [
              {
                scale: appear.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0.55, 1],
                }),
              },
            ],
          },
        ]}
      >
        <Ionicons name={slide.icon} size={iconSize} color={slide.ink} />
      </Animated.View>

      <Animated.View
        style={[
          styles.chip,
          styles.chipTop,
          {
            backgroundColor: slide.tint,
            opacity: appear,
            transform: [
              {
                translateY: appear.interpolate({
                  inputRange: [0, 1],
                  outputRange: [14, 0],
                }),
              },
            ],
          },
        ]}
      >
        <View style={[styles.chipDot, { backgroundColor: slide.ink }]} />
        <Text style={styles.chipText}>{slide.chips[0]}</Text>
      </Animated.View>

      <Animated.View
        style={[
          styles.chip,
          styles.chipBottom,
          {
            backgroundColor: slide.tint,
            opacity: appear,
            transform: [
              {
                translateY: appear.interpolate({
                  inputRange: [0, 1],
                  outputRange: [-14, 0],
                }),
              },
            ],
          },
        ]}
      >
        <View style={[styles.chipDot, { backgroundColor: slide.ink }]} />
        <Text style={styles.chipText}>{slide.chips[1]}</Text>
      </Animated.View>
    </View>
  );
}

/**
 * Slide-to-confirm control, carried over from the original landing screen.
 * The last onboarding page uses it in place of a plain button.
 */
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
          slideX.setValue(Math.max(0, Math.min(gesture.dx, maxSlide)));
        },
        onPanResponderRelease: (_, gesture) => {
          if (gesture.dx >= maxSlide * 0.65) {
            Animated.timing(slideX, {
              toValue: maxSlide,
              duration: 160,
              useNativeDriver: false,
            }).start(() => {
              onComplete?.();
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
    [slideX, maxSlide, onComplete],
  );

  // The resting prompt holds its place until the thumb is under way, then
  // hands over to the closing line. Both labels share the same centred slot so
  // the track never looks empty while the thumb travels.
  const labelOpacity = slideX.interpolate({
    inputRange: [0, maxSlide * 0.22, maxSlide * 0.5],
    outputRange: [1, 1, 0],
    extrapolate: 'clamp',
  });

  // "Let's go" stays visible once it appears, including after the slide
  // completes, so the finished control still reads as a confirmation.
  const readyOpacity = slideX.interpolate({
    inputRange: [0, maxSlide * 0.3, maxSlide * 0.6],
    outputRange: [0, 0, 1],
    extrapolate: 'clamp',
  });

  const fillWidth = slideX.interpolate({
    inputRange: [0, maxSlide],
    // The trail starts empty, so at rest the button is just the amber track
    // with the dark thumb; while dragging it fills the whole height behind it.
    outputRange: [0, trackWidth],
    extrapolate: 'clamp',
  });



  const finishFromKeyboard = () => {
    Animated.timing(slideX, {
      toValue: maxSlide,
      duration: 160,
      useNativeDriver: false,
    }).start(() => onComplete?.());
  };

  return (
    <View
      style={styles.slideTrack}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel="Slide to get started"
      accessibilityHint="Drag the arrow to the right to create an account"
      accessibilityActions={[{ name: 'activate', label: 'Create an account' }]}
      onAccessibilityAction={(event) => {
        if (event.nativeEvent.actionName === 'activate') finishFromKeyboard();
      }}
      onLayout={(event) => setTrackWidth(event.nativeEvent.layout.width)}
    >
      <Animated.View
        pointerEvents="none"
        style={[styles.slideFill, { width: fillWidth }]}
      />

      <View pointerEvents="none" style={styles.slideLabelWrap}>
        <Animated.Text style={[styles.slideLabel, { opacity: labelOpacity }]}>
          Slide to get started
        </Animated.Text>
        <Animated.Text
          style={[styles.slideLabel, styles.slideLabelAlt, { opacity: readyOpacity }]}
        >
          Let&apos;s go
        </Animated.Text>
      </View>

      <Animated.View
        {...panResponder.panHandlers}
        style={[styles.slideThumb, { transform: [{ translateX: slideX }] }]}
      >
        <Ionicons name="arrow-forward" size={20} color={colors.onPrimaryFixed} />
      </Animated.View>
    </View>
  );
}

function Slide({ slide, index, page, width, rotate, compact }) {
  const typed = useTypewriter(slide.title, page === index);

  return (
    <View style={[styles.slide, { width }]}>
      <SlideArt
        slide={slide}
        rotate={rotate}
        compact={compact}
        active={page === index}
      />

      <View
        style={[styles.titleWrap, compact && styles.titleWrapCompact]}
      >
        <Text style={[styles.title, compact && styles.titleCompact]}>
          {typed}
        </Text>
      </View>
      <Text style={styles.body}>{slide.body}</Text>
    </View>
  );
}

export default function OnboardingScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();
  // The frame is capped at 460 wide and inset by CONTENT_PADDING on both
  // sides; a page wide than the padded area let the art, chips and headline
  // spill past the screen edge on narrow phones.
  const frameWidth = Math.min(window.width, 460);
  const pageWidth = Math.max(240, frameWidth - CONTENT_PADDING * 2);
  const compact = window.height < 700;

  const scrollRef = useRef(null);
  const [page, setPage] = useState(0);
  const [spin] = useState(() => new Animated.Value(0));

  const isLast = page === SLIDES.length - 1;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(spin, {
        toValue: 1,
        duration: 22000,
        easing: Easing.linear,
        useNativeDriver: false,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [spin]);

  const rotate = spin.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  // A recovery email can land on the Site URL instead of `/reset-password`;
  // hand it over rather than showing onboarding.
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

  const goSignIn = useCallback(() => router.push('/sign-in'), [router]);
  const goSignUp = useCallback(() => router.push('/sign-up'), [router]);

  const goToPage = (next) => {
    const target = Math.max(0, Math.min(SLIDES.length - 1, next));
    setPage(target);
    scrollRef.current?.scrollTo({ x: target * pageWidth, animated: true });
  };

  const next = () => {
    if (isLast) {
      goSignUp();
      return;
    }
    goToPage(page + 1);
  };

  return (
    <View style={styles.root}>
      <View
        style={[
          styles.content,
          {
            paddingTop: insets.top + spacing.md,
            paddingBottom: Math.max(insets.bottom, spacing.lg) + spacing.md,
          },
        ]}
      >
        <View style={styles.header}>
          <View style={styles.brandRow}>
            <BrandLogo size={34} />
            <Text style={styles.brandName}>Tickit</Text>
          </View>

          <Pressable
            onPress={goSignIn}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="Skip onboarding and sign in"
            style={({ pressed }) => [styles.skipBtn, pressed && styles.pressed]}
          >
            <Text style={styles.skipText}>Skip</Text>
            <Ionicons name="arrow-forward" size={14} color={colors.secondary} />
          </Pressable>
        </View>

        <ScrollView
          ref={scrollRef}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          style={[styles.carousel, { width: pageWidth }]}
          contentContainerStyle={styles.carouselContent}
          onMomentumScrollEnd={(event) => {
            const offset = event.nativeEvent.contentOffset.x;
            setPage(Math.round(offset / pageWidth));
          }}
        >
          {SLIDES.map((slide, index) => (
            <Slide
              key={slide.id}
              slide={slide}
              index={index}
              page={page}
              width={pageWidth}
              rotate={rotate}
              compact={compact}
            />
          ))}
        </ScrollView>

        <View style={styles.footer}>
          <View style={styles.dots}>
            {SLIDES.map((item, index) => (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                accessibilityLabel={`Go to onboarding page ${index + 1}`}
                accessibilityState={{ selected: index === page }}
                onPress={() => goToPage(index)}
                hitSlop={8}
                style={[
                  styles.dot,
                  index === page ? styles.dotActive : styles.dotIdle,
                ]}
              />
            ))}
          </View>

          {isLast ? (
            <SlideToStart onComplete={goSignUp} />
          ) : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Next"
              onPress={next}
              style={({ pressed }) => [
                styles.primaryBtn,
                pressed && styles.btnPressed,
              ]}
            >
              <Text style={styles.primaryText}>Next</Text>
              <Ionicons
                name="arrow-forward"
                size={17}
                color={colors.onPrimaryFixed}
              />
            </Pressable>
          )}

          <Pressable
            onPress={goSignIn}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="I already have an account"
            style={({ pressed }) => pressed && styles.pressed}
          >
            <Text style={styles.signInText}>I already have an account</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.surface,
  },
  content: {
    flex: 1,
    width: '100%',
    maxWidth: 460,
    alignSelf: 'center',
    paddingHorizontal: CONTENT_PADDING,
    justifyContent: 'space-between',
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
    gap: 9,
    minWidth: 0,
    flexShrink: 1,
  },
  brandName: {
    fontSize: 18,
    lineHeight: 26,
    fontFamily: 'PlusJakartaSans_800ExtraBold',
    letterSpacing: -0.4,
    color: colors.onSurface,
  },
  skipBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 9,
    paddingHorizontal: 14,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainerLow,
    flexShrink: 0,
  },
  skipText: {
    ...type.labelMd,
    fontSize: 12,
    // Generous line height: the font's natural metrics are taller than 15px at
    // this size, and a tight box clipped the top of the S and the p descender.
    lineHeight: 17,
    color: colors.secondary,
  },
  pressed: {
    opacity: 0.7,
  },

  /* Carousel */
  // Take the space between header and footer instead of collapsing to the
  // slide's natural height, which used to clip the top of the orbit ring.
  carousel: {
    flex: 1,
    alignSelf: 'center',
  },
  carouselContent: {
    alignItems: 'center',
  },
  slide: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  art: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
  },
  artRing: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  orbitDot: {
    position: 'absolute',
    top: 2,
    width: 9,
    height: 9,
    borderRadius: radii.pill,
  },
  orbitDotAlt: {
    top: 'auto',
    bottom: 30,
    left: 12,
    width: 7,
    height: 7,
  },
  orbitDotLow: {
    top: 'auto',
    bottom: 52,
    right: 8,
    width: 6,
    height: 6,
  },
  iconCircle: {
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chip: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
  },
  chipTop: {
    top: 12,
    right: 4,
  },
  chipBottom: {
    bottom: 14,
    left: 4,
  },
  chipDot: {
    width: 5,
    height: 5,
    borderRadius: radii.pill,
  },
  chipText: {
    ...type.labelSm,
    fontSize: 10,
    lineHeight: 14,
    letterSpacing: 0.2,
    color: colors.onSurface,
  },
  // Reserving two lines keeps the body from jumping while the headline types,
  // but the reserved space is centred so a one-line title has no dead gap.
  titleWrap: {
    minHeight: 74,
    width: '100%',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  titleWrapCompact: {
    minHeight: 62,
  },
  title: {
    width: '100%',
    textAlign: 'center',
    fontFamily: 'PlusJakartaSans_800ExtraBold',
    fontSize: 27,
    lineHeight: 36,
    letterSpacing: -0.7,
    color: colors.onSurface,
  },
  titleCompact: {
    fontSize: 24,
    lineHeight: 32,
  },
  body: {
    ...type.bodyLg,
    fontSize: 14.5,
    lineHeight: 22,
    textAlign: 'center',
    color: colors.secondary,
    marginTop: 8,
    paddingHorizontal: 16,
  },

  /* Footer */
  footer: {
    gap: spacing.md,
  },
  dots: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 2,
  },
  dot: {
    height: 5,
    borderRadius: radii.pill,
  },
  dotActive: {
    width: 24,
    backgroundColor: colors.primaryContainer,
  },
  dotIdle: {
    width: 5,
    backgroundColor: colors.surfaceContainerHigh,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 56,
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderRadius: radii.pill,
    backgroundColor: colors.primaryContainer,
  },
  btnPressed: {
    transform: [{ scale: 0.985 }],
  },
  primaryText: {
    fontFamily: 'PlusJakartaSans_800ExtraBold',
    fontSize: 15,
    lineHeight: 21,
    letterSpacing: -0.1,
    color: colors.onPrimaryFixed,
  },
  signInText: {
    ...type.labelMd,
    fontSize: 12.5,
    lineHeight: 18,
    color: colors.primary,
    textAlign: 'center',
    paddingVertical: 6,
  },

  /* Slide to get started */
  slideTrack: {
    width: '100%',
    height: 58,
    borderRadius: radii.pill,
    // Two-tone at rest: the amber track with the deep amber fill cap under the
    // thumb, which then follows the drag.
    backgroundColor: colors.primaryContainer,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
    paddingHorizontal: THUMB_SIZE + TRACK_PADDING * 2,
  },
  // A pale trail, so the dark label stays readable as the fill passes under
  // it. The dark thumb is the second colour at rest.
  slideFill: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    borderRadius: radii.pill,
    backgroundColor: colors.primaryFixed,
  },
  // Light thumb on the amber track: clearly separated from the track, and dark
  // ink stays readable if the centred label passes over the thumb mid-drag.
  slideThumb: {
    position: 'absolute',
    left: TRACK_PADDING,
    top: TRACK_PADDING,
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: radii.pill,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#2a1700',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 6,
    elevation: 3,
  },
  slideLabelWrap: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: THUMB_SIZE + TRACK_PADDING * 2,
    // Above the thumb, so the centred closing line is never hidden by it.
    zIndex: 2,
  },
  slideLabel: {
    fontFamily: 'PlusJakartaSans_800ExtraBold',
    fontSize: 15,
    lineHeight: 21,
    letterSpacing: -0.1,
    color: colors.onPrimaryFixed,
    textAlign: 'center',
  },
  slideLabelAlt: {
    position: 'absolute',
    // Deep amber ink, matching the resting prompt, so the closing line stays
    // readable over both the pale trail and the amber track.
    color: colors.onPrimaryFixed,
  },
});
