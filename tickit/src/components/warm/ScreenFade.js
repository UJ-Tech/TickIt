import { useEffect, useMemo } from 'react';
import { Animated, Platform, StyleSheet } from 'react-native';

/** Web has no native animated module; JS-driven animation avoids the warning. */
const NATIVE_DRIVER = Platform.OS !== 'web';

/**
 * Fade + lift on mount. Combined with the stack's slide transition this makes
 * screens feel like they render in, and the stack slides them out on back.
 */
export default function ScreenFade({ children, style, delay = 0 }) {
  const progress = useMemo(() => new Animated.Value(0), []);

  useEffect(() => {
    const animation = Animated.timing(progress, {
      toValue: 1,
      duration: 320,
      delay,
      useNativeDriver: NATIVE_DRIVER,
    });
    animation.start();
    return () => animation.stop();
  }, [progress, delay]);

  const translateY = useMemo(
    () =>
      progress.interpolate({
        inputRange: [0, 1],
        outputRange: [12, 0],
      }),
    [progress],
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
