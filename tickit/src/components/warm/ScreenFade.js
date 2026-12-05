import { useEffect, useMemo } from 'react';
import { Animated, Platform, StyleSheet } from 'react-native';

/**
 * Web and Jest have no native animated module, so the animation is driven on
 * the JS thread there to avoid warnings and missing-module crashes.
 */
const NATIVE_DRIVER =
  Platform.OS !== 'web' && !process.env.JEST_WORKER_ID;

/**
 * Fade + lift on mount. Combined with the stack's per-route transition
 * (`src/navigation/transitions.js`) this makes every screen render in instead
 * of popping in, and it keeps working after a hot reload because it is driven
 * by the screen's own mount.
 */
export default function ScreenFade({
  children,
  style,
  delay = 0,
  duration = 320,
  distance = 12,
}) {
  const progress = useMemo(() => new Animated.Value(0), []);

  useEffect(() => {
    const animation = Animated.timing(progress, {
      toValue: 1,
      duration,
      delay,
      useNativeDriver: NATIVE_DRIVER,
    });
    animation.start();
    return () => animation.stop();
  }, [progress, delay, duration]);

  const translateY = useMemo(
    () =>
      progress.interpolate({
        inputRange: [0, 1],
        outputRange: [distance, 0],
      }),
    [progress, distance],
  );

  return (
    <Animated.View
      style={[
        styles.root,
        style,
        { opacity: progress, transform: [{ translateY }] },
      ]}
    >
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
