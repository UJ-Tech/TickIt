/* eslint-disable react-hooks/refs -- PanResponder callbacks read the ref only
   from gesture events (never during render); this is the supported imperative
   Animated/PanResponder pattern. */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  PanResponder,
  Platform,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { colors, radii } from '../../theme/tokens';

const ACTION_WIDTH = 96;
const THRESHOLD = 78;
const MAX_DRAG = 132;
/** Movement (px) before a press is treated as a swipe, not a tap. */
const DRAG_SLOP = 4;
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
 * scrolling still feels normal). The gesture is claimed during the capture
 * phase, which cancels the card's own press so a swipe never navigates.
 */
export default function SwipeableRow({
  children,
  onApprove,
  onEdit,
  approveLabel = 'Approve',
  editLabel = 'Edit',
  enabled = true,
  radius = radii.xl,
  style,
}) {
  const translateX = useMemo(() => new Animated.Value(0), []);
  const busy = useRef(false);
  const dragged = useRef(false);
  const lastDx = useRef(0);
  const releaseTimer = useRef(null);
  const wrapRef = useRef(null);
  // The action controls are mounted only while a drag is in progress, so they
  // can never show through or reserve space when the card is at rest.
  const [active, setActive] = useState(false);
  const [clipping, setClipping] = useState(false);
  const latest = useRef({ enabled, onApprove, onEdit });

  useEffect(() => {
    latest.current = { enabled, onApprove, onEdit };
  }, [enabled, onApprove, onEdit]);

  // Browsers emit a click after a drag. Swallow that click in the capture
  // phase so the underlying card's onPress can't navigate mid-swipe.
  useEffect(() => {
    if (Platform.OS !== 'web') return undefined;
    const node = wrapRef.current;
    if (!node || typeof node.addEventListener !== 'function') return undefined;

    const suppress = (event) => {
      if (!dragged.current) return;
      dragged.current = false;
      event.preventDefault();
      event.stopPropagation();
    };

    node.addEventListener('click', suppress, true);
    return () => node.removeEventListener('click', suppress, true);
  }, []);

  useEffect(
    () => () => {
      if (releaseTimer.current) {
        clearTimeout(releaseTimer.current);
      }
    },
    [],
  );

  // Keep a drag flagged long enough for the trailing click to be swallowed,
  // then clear it so the next legitimate tap still works.
  const armDragReset = useCallback(() => {
    if (releaseTimer.current) {
      clearTimeout(releaseTimer.current);
    }
    releaseTimer.current = setTimeout(() => {
      dragged.current = false;
      releaseTimer.current = null;
    }, 400);
  }, []);

  const settle = useCallback(() => {
    Animated.spring(translateX, {
      toValue: 0,
      useNativeDriver: NATIVE_DRIVER,
      friction: 7,
      tension: 70,
    }).start(() => {
      setClipping(false);
      setActive(false);
    });
  }, [translateX]);

  const responder = useMemo(() => {
    const shouldClaim = (_event, gesture) => {
      const { enabled: isEnabled } = latest.current;
      return (
        isEnabled &&
        !busy.current &&
        Math.abs(gesture.dx) > 9 &&
        Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.3
      );
    };

    return PanResponder.create({
      onMoveShouldSetPanResponder: shouldClaim,
      onMoveShouldSetPanResponderCapture: shouldClaim,
      onPanResponderGrant: () => {
        dragged.current = true;
        lastDx.current = 0;
        setActive(true);
        // Clip only while the card is in motion so its resting shadow shows.
        setClipping(true);
      },
      onPanResponderMove: (_event, gesture) => {
        if (Math.abs(gesture.dx) > DRAG_SLOP) {
          dragged.current = true;
        }
        const dx = Math.max(-MAX_DRAG, Math.min(MAX_DRAG, gesture.dx));
        lastDx.current = dx;
        translateX.setValue(dx);
      },
      onPanResponderRelease: () => {
        const { onApprove: approve, onEdit: edit } = latest.current;
        const dx = lastDx.current;

        if (dx <= -THRESHOLD && approve) {
          busy.current = true;
          armDragReset();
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

        if (dx >= THRESHOLD && edit) {
          busy.current = true;
          armDragReset();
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
        armDragReset();
      },
      onPanResponderTerminate: () => {
        settle();
        armDragReset();
      },
    });
  }, [translateX, settle, armDragReset]);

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
    <View
      ref={wrapRef}
      style={[
        {
          borderRadius: radius,
          overflow: clipping ? 'hidden' : 'visible',
        },
        style,
      ]}
    >
      {active ? (
        <View style={styles.actions} pointerEvents="none">
          <Animated.View
            style={[
              styles.actionPill,
              styles.editAction,
              { opacity: editOpacity },
            ]}
          >
            <Text style={styles.editGlyph}>{'✎'}</Text>
            <Text style={styles.editLabel}>{editLabel}</Text>
          </Animated.View>
          <Animated.View
            style={[
              styles.actionPill,
              styles.approveAction,
              { opacity: approveOpacity },
            ]}
          >
            <Text style={styles.approveGlyph}>{'✓'}</Text>
            <Text style={styles.approveLabel}>{approveLabel}</Text>
          </Animated.View>
        </View>
      ) : null}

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
  actions: {
    ...StyleSheet.absoluteFillObject,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 6,
  },
  actionPill: {
    width: ACTION_WIDTH - 20,
    height: 54,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
    borderRadius: radii.pill,
  },
  editAction: {
    backgroundColor: '#fde8c8',
  },
  approveAction: {
    backgroundColor: colors.emeraldSoft,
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
