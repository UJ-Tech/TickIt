/* eslint-disable react-hooks/refs -- PanResponder callbacks read the ref only
   from gesture events (never during render); this is the supported imperative
   Animated/PanResponder pattern. */
import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import {
  Animated,
  Easing,
  PanResponder,
  Platform,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { colors, radii } from '../../theme/tokens';

const ACTION_WIDTH = 88;
const THRESHOLD = 62;
const MAX_DRAG = ACTION_WIDTH;
/** Movement (px) before a press is treated as a swipe, not a tap. */
const DRAG_SLOP = 4;
/** Web has no native animated module; JS-driven animation avoids the warning. */
const NATIVE_DRIVER = Platform.OS !== 'web';

/**
 * Horizontal swipe wrapper.
 *
 *   swipe left  → Approve  (green panel revealed on the right)
 *   swipe right → Edit     (amber panel revealed on the left)
 *
 * The panels sit flush behind the card at full row height, exactly like
 * Gmail's swipe actions: no floating pills, no header above the card, no
 * coloured gutter at rest. The card itself is opaque and drawn on top, so
 * nothing shows until the row is actually dragged; the wrapper clips
 * everything to the card radius. Swiping past the threshold animates the
 * card fully open and runs the action (Edit opens the task editor), then
 * springs the card back.
 *
 * Each side takes a state:
 *   'ready'  → coloured panel, action runs
 *   'locked' → neutral panel with a lock, the row springs back instead
 *   'hidden' → no panel and the swipe is ignored on that side
 *
 * Callers derive these from the task permissions, so a read-only task or a
 * request that someone else has to approve cannot be acted on by accident.
 */
export default function SwipeableRow({
  children,
  onApprove,
  onEdit,
  approveLabel = 'Approve',
  editLabel = 'Edit',
  approveLockedLabel = 'Locked',
  editLockedLabel = 'View only',
  approveState = onApprove ? 'ready' : 'hidden',
  editState = onEdit ? 'ready' : 'hidden',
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
  const latest = useRef({
    enabled,
    onApprove,
    onEdit,
    approveState,
    editState,
  });

  useEffect(() => {
    latest.current = {
      enabled,
      onApprove,
      onEdit,
      approveState,
      editState,
    };
  }, [enabled, onApprove, onEdit, approveState, editState]);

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
      friction: 8,
      tension: 80,
    }).start();
  }, [translateX]);

  const commit = useCallback(
    (direction) => {
      const { approveState: approve, editState: edit } = latest.current;
      const state = direction < 0 ? approve : edit;
      const action =
        direction < 0 ? latest.current.onApprove : latest.current.onEdit;

      busy.current = true;
      armDragReset();

      Animated.timing(translateX, {
        toValue: direction * MAX_DRAG,
        duration: 130,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: NATIVE_DRIVER,
      }).start(() => {
        // A locked panel is visible feedback only; the action never runs.
        if (state === 'ready') action?.();
        settle();
        busy.current = false;
      });
    },
    [translateX, settle, armDragReset],
  );

  const responder = useMemo(() => {
    const shouldClaim = (_event, gesture) => {
      const {
        enabled: isEnabled,
        approveState: approve,
        editState: edit,
      } = latest.current;
      return (
        isEnabled &&
        (approve !== 'hidden' || edit !== 'hidden') &&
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
        const {
          approveState: approve,
          editState: edit,
          onApprove,
          onEdit: editAction,
        } = latest.current;
        const dx = lastDx.current;

        if (dx <= -THRESHOLD && approve !== 'hidden' && onApprove) {
          commit(-1);
          return;
        }

        if (dx >= THRESHOLD && edit !== 'hidden' && editAction) {
          commit(1);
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
  }, [translateX, settle, armDragReset, commit]);

  // Panels fade in almost immediately once the card starts moving, so the
  // icon reads as one solid surface with the row instead of a ghost.
  const editOpacity = useMemo(
    () =>
      translateX.interpolate({
        inputRange: [0, 24],
        outputRange: [0, 1],
        extrapolate: 'clamp',
      }),
    [translateX],
  );

  const approveOpacity = useMemo(
    () =>
      translateX.interpolate({
        inputRange: [-24, 0],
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
          overflow: 'hidden',
        },
        style,
      ]}
    >
      <View style={styles.actions} pointerEvents="none">
        {editState !== 'hidden' ? (
          <Animated.View
            style={[
              styles.actionPanel,
              editState === 'ready' ? styles.editAction : styles.lockedAction,
              { opacity: editOpacity },
            ]}
          >
            {editState === 'ready' ? (
              <Text style={styles.editGlyph}>{'✎'}</Text>
            ) : (
              <Ionicons
                name="lock-closed"
                size={14}
                color={colors.secondary}
              />
            )}
            <Text
              style={
                editState === 'ready' ? styles.editLabel : styles.lockedLabel
              }
            >
              {editState === 'ready' ? editLabel : editLockedLabel}
            </Text>
          </Animated.View>
        ) : null}

        {approveState !== 'hidden' ? (
          <Animated.View
            style={[
              styles.actionPanel,
              approveState === 'ready'
                ? styles.approveAction
                : styles.lockedAction,
              { opacity: approveOpacity },
            ]}
          >
            {approveState === 'ready' ? (
              <Text style={styles.approveGlyph}>{'✓'}</Text>
            ) : (
              <Ionicons
                name="lock-closed"
                size={14}
                color={colors.secondary}
              />
            )}
            <Text
              style={
                approveState === 'ready'
                  ? styles.approveLabel
                  : styles.lockedLabel
              }
            >
              {approveState === 'ready' ? approveLabel : approveLockedLabel}
            </Text>
          </Animated.View>
        ) : null}
      </View>

      <Animated.View
        style={[styles.card, { transform: [{ translateX }] }]}
        {...responder.panHandlers}
      >
        {children}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  // Full-height panels flush with the row, exactly like Gmail. The wrapper
  // clips them to the card radius, so they read as part of the row instead of
  // buttons floating on top of it.
  actions: {
    // `StyleSheet.absoluteFillObject` was removed from React Native 0.88, so
    // it is undefined on native (web still ships a shim). Spell the insets out
    // or the action layer falls into normal flow above the card on Android.
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 0,
    flexDirection: 'row',
    alignItems: 'stretch',
    justifyContent: 'space-between',
  },
  actionPanel: {
    width: ACTION_WIDTH,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  editAction: {
    backgroundColor: '#fde8c8',
  },
  approveAction: {
    backgroundColor: colors.emeraldSoft,
  },
  lockedAction: {
    backgroundColor: colors.surfaceContainer,
  },
  lockedLabel: {
    fontSize: 10,
    fontFamily: 'PlusJakartaSans_700Bold',
    color: colors.secondary,
  },
  editGlyph: {
    fontSize: 18,
    color: colors.onPrimaryContainer,
  },
  editLabel: {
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
    fontSize: 10,
    fontFamily: 'PlusJakartaSans_700Bold',
    color: colors.emerald,
  },
  card: {
    zIndex: 1,
  },
});
