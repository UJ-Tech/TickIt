/* eslint-disable react-hooks/refs, react-hooks/purity --
 * PanResponder is React Native's imperative gesture API. Its callbacks read
 * refs and the clock only while a gesture is active, never during render. */
import { useMemo, useRef, useState } from 'react';
import { Animated, PanResponder, View } from 'react-native';

/** Long press to pick up a card, drag it, then commit its destination. */
export default function DraggableTask({ children, onDrop, style }) {
  const drag = useRef(new Animated.ValueXY()).current;
  const touchStartedAt = useRef(0);
  const [dragging, setDragging] = useState(false);

  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        onMoveShouldSetPanResponderCapture: (_event, gesture) =>
          Date.now() - touchStartedAt.current >= 250 &&
          (Math.abs(gesture.dx) > 4 || Math.abs(gesture.dy) > 4),
        onPanResponderGrant: () => setDragging(true),
        onPanResponderMove: (_event, gesture) => {
          drag.setValue({ x: gesture.dx, y: gesture.dy });
        },
        onPanResponderRelease: (_event, gesture) => {
          onDrop?.(gesture.dx, gesture.dy);
          setDragging(false);
          Animated.spring(drag, {
            toValue: { x: 0, y: 0 },
            useNativeDriver: true,
            stiffness: 220,
            damping: 22,
            mass: 0.8,
          }).start();
        },
        onPanResponderTerminate: () => {
          setDragging(false);
          Animated.spring(drag, {
            toValue: { x: 0, y: 0 },
            useNativeDriver: true,
          }).start();
        },
      }),
    [drag, onDrop],
  );

  return (
    <View
      onTouchStart={() => {
        touchStartedAt.current = Date.now();
      }}
      {...responder.panHandlers}
    >
      <Animated.View
        style={[
          style,
          {
            transform: [
              { translateX: drag.x },
              { translateY: drag.y },
            ],
            opacity: dragging ? 0.9 : 1,
            zIndex: dragging ? 5 : 0,
          },
        ]}
      >
        {children}
      </Animated.View>
    </View>
  );
}
