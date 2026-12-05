/* eslint-disable react-hooks/refs -- PanResponder callbacks read the ref only
   from gesture events (never during render); this is the supported imperative
   Animated/PanResponder pattern. */
import { useCallback, useEffect, useMemo, useRef } from 'react';
import {
  Animated,
  PanResponder,
  Platform,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { colors, radii, spacing } from '../../theme/tokens';

const ACTION_WIDTH = 96;
const THRESHOLD = 78;
const MAX_DRAG = 132;
/** Web has no native animated module; JS-driven animation avoids the warning. */
const NATIVE_DRIVER = Platform.OS !== 'web';

/**
 * Horizontal swipe wrapper.
 *
 *   swipe left  → Approve  (green panel on the right)
 *   swipe right → Edit     (amber panel on the left)
 *
 * Uses the built-in PanResponder so it works without extra gesture libraries,
 * and only claims the gesture when the drag is clearly horizontal (so vertical
 * scrolling still feels normal).
 */
export default function SwipeableRow({
  children,
  onApprove,
  onEdit,
  approveLabel = 'Approve',
  editLabel = 'Edit',
  enabled = true,
  style,
}) {
  const translateX = useMemo(() => new Animated.Value(0), []);
  const busy = useRef(false);
  const latest = useRef({ enabled, onApprove, onEdit });

  useEffect(() => {
    latest.current = { enabled, onApprove, onEdit };
  }, [enabled, onApprove, onEdit]);

  const settle = useCallback(() => {
    Animated.spring(translateX, {
      toValue: 0,
      useNativeDriver: NATIVE_DRIVER,
      friction: 7,
      tension: 70,
    }).start();
  }, [translateX]);

  const responder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_event, gesture) => {
          const { enabled: isEnabled } = latest.current;
          return (
            isEnabled &&
            !busy.current &&
            Math.abs(gesture.dx) > 9 &&
            Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.3
          );
        },
        onPanResponderMove: (_event, gesture) => {
          translateX.setValue(
            Math.max(-MAX_DRAG, Math.min(MAX_DRAG, gesture.dx)),
          );
        },
        onPanResponderRelease: (_event, gesture) => {
          const { onApprove: approve, onEdit: edit } = latest.current;

          if (gesture.dx <= -THRESHOLD && approve) {
            busy.current = true;
            Animated.timing(translateX, {
              toValue: -ACTION_WIDTH,
              duration: 110,
              useNativeDriver: NATIVE_DRIVER,
            }).start(() => {
              approve();
              settle();
              busy.current = false;
            });
            return;
          }

          if (gesture.dx >= THRESHOLD && edit) {
            busy.current = true;
            Animated.timing(translateX, {
              toValue: ACTION_WIDTH,
              duration: 110,
              useNativeDriver: NATIVE_DRIVER,
            }).start(() => {
              edit();
              settle();
              busy.current = false;
            });
            return;
          }

          settle();
        },
        onPanResponderTerminate: settle,
      }),
    [translateX, settle],
  );

  const editOpacity = useMemo(
    () =>
      translateX.interpolate({
        inputRange: [0, THRESHOLD],
        outputRange: [0, 1],
        extrapolate: 'clamp',
      }),
    [translateX],
  );

  const approveOpacity = useMemo(
    () =>
      translateX.interpolate({
        inputRange: [-THRESHOLD, 0],
        outputRange: [1, 0],
        extrapolate: 'clamp',
      }),
    [translateX],
  );

  return (
    <View style={[styles.wrap, style]}>
      <View style={styles.actions} pointerEvents="none">
        <Animated.View
          style={[styles.action, styles.editAction, { opacity: editOpacity }]}
        >
          <Text style={styles.editGlyph}>{'✎'}</Text>
          <Text style={styles.editLabel}>{editLabel}</Text>
        </Animated.View>
        <Animated.View
          style={[
            styles.action,
            styles.approveAction,
            { opacity: approveOpacity },
          ]}
        >
          <Text style={styles.approveGlyph}>{'✓'}</Text>
          <Text style={styles.approveLabel}>{approveLabel}</Text>
        </Animated.View>
      </View>

      <Animated.View
        style={{ transform: [{ translateX }] }}
        {...responder.panHandlers}
      >
        {children}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    borderRadius: radii.xl,
    overflow: 'hidden',
  },
  actions: {
    ...StyleSheet.absoluteFillObject,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  action: {
    width: ACTION_WIDTH + 12,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  editAction: {
    backgroundColor: '#fde8c8',
    borderTopLeftRadius: radii.xl,
    borderBottomLeftRadius: radii.xl,
  },
  approveAction: {
    backgroundColor: colors.emeraldSoft,
    borderTopRightRadius: radii.xl,
    borderBottomRightRadius: radii.xl,
  },
  editGlyph: {
    fontSize: 18,
    color: colors.onPrimaryContainer,
  },
  editLabel: {
    marginTop: 2,
    fontSize: 10,
    fontFamily: 'PlusJakartaSans_700Bold',
    color: colors.onPrimaryContainer,
  },
  approveGlyph: {
    fontSize: 18,
    fontFamily: 'PlusJakartaSans_800ExtraBold',
    color: colors.emerald,
  },
  approveLabel: {
    marginTop: 2,
    fontSize: 10,
    fontFamily: 'PlusJakartaSans_700Bold',
    color: colors.emerald,
  },
});
