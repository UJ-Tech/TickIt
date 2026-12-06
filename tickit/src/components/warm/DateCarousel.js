import { useEffect, useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { CAROUSEL_DAYS, WEEKDAY_SHORT } from '../../data/tasks';
import { useAccent } from '../../theme/accent';
import { colors, radii, shadows, spacing, type } from '../../theme/tokens';

const ITEM_WIDTH = 82;
const GAP = 10;
const STRIDE = ITEM_WIDTH + GAP;

/**
 * Carousel-style date picker.
 *
 * - Active day is bigger, amber, and shadowed.
 * - Horizontal swipes snap one day at a time.
 * - The active day is centred on first render and after a tap.
 *
 * The window now covers two years (756 days). Mapping that into a plain
 * ScrollView mounted every card at once and made swiping stutter, so this is a
 * virtualized FlatList with a fixed item layout — only a handful of days are
 * mounted at a time.
 */
export default function DateCarousel({
  activeKey,
  onSelect,
  days = CAROUSEL_DAYS,
}) {
  const listRef = useRef(null);
  const lastIndex = useRef(-1);
  const accent = useAccent();
  const [width, setWidth] = useState(0);

  const activeIndex = Math.max(
    0,
    days.findIndex((item) => item.key === activeKey),
  );

  // Keep the carousel in sync when the day changes from elsewhere (week /
  // month views). Gesture-driven and tapped changes update `lastIndex` before
  // calling onSelect, so this effect only reacts to external changes.
  useEffect(() => {
    if (!width || lastIndex.current === activeIndex) return;

    const first = lastIndex.current === -1;
    lastIndex.current = activeIndex;

    listRef.current?.scrollToOffset({
      offset: activeIndex * STRIDE,
      animated: !first,
    });
  }, [width, activeIndex]);

  const centreOn = (index, animated) => {
    lastIndex.current = index;
    listRef.current?.scrollToOffset({ offset: index * STRIDE, animated });
  };

  const handleMomentumEnd = (event) => {
    const offset = event.nativeEvent.contentOffset.x;
    const index = Math.max(
      0,
      Math.min(days.length - 1, Math.round(offset / STRIDE)),
    );
    const item = days[index];

    if (item && item.key !== activeKey) {
      lastIndex.current = index;
      onSelect?.(item);
    }

    if (Math.abs(offset - index * STRIDE) > 1) {
      centreOn(index, true);
    }
  };

  const renderItem = ({ item, index }) => {
    const isActive = item.key === activeKey;

    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${WEEKDAY_SHORT[item.weekdayIndex]} ${item.day}`}
        accessibilityState={{ selected: isActive }}
        onPress={() => {
          onSelect?.(item);
          centreOn(index, true);
        }}
        style={({ pressed }) => [styles.item, pressed && styles.pressed]}
      >
        <View
          style={[
            styles.card,
            isActive
              ? [
                  styles.cardActive,
                  {
                    backgroundColor: accent.container,
                    borderColor: accent.container,
                  },
                ]
              : styles.cardIdle,
          ]}
        >
          <Text style={[styles.weekday, isActive && { color: accent.on }]}>
            {WEEKDAY_SHORT[item.weekdayIndex]}
          </Text>
          <Text
            style={[
              styles.date,
              isActive && [styles.dateActive, { color: accent.on }],
            ]}
          >
            {item.day}
          </Text>
          <View
            style={[styles.dot, isActive && { backgroundColor: accent.on }]}
          />
        </View>
      </Pressable>
    );
  };

  const sidePadding = Math.max(0, (width - ITEM_WIDTH) / 2);

  return (
    <View
      style={styles.wrap}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
    >
      <FlatList
        ref={listRef}
        data={days}
        horizontal
        keyExtractor={(item) => item.key}
        renderItem={renderItem}
        showsHorizontalScrollIndicator={false}
        decelerationRate="fast"
        snapToInterval={STRIDE}
        snapToAlignment="start"
        scrollEventThrottle={16}
        onMomentumScrollEnd={handleMomentumEnd}
        getItemLayout={(_, index) => ({
          length: STRIDE,
          offset: index * STRIDE,
          index,
        })}
        initialNumToRender={7}
        maxToRenderPerBatch={10}
        windowSize={5}
        removeClippedSubviews
        contentContainerStyle={[
          styles.track,
          { paddingHorizontal: sidePadding || spacing.xl },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: '100%',
  },
  track: {
    alignItems: 'center',
  },
  item: {
    width: ITEM_WIDTH,
    height: 100,
    marginRight: GAP,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.lg,
    borderWidth: 1,
  },
  cardIdle: {
    width: 62,
    height: 80,
    backgroundColor: colors.surfaceContainerLowest,
    borderColor: colors.outlineSofter,
    ...shadows.chip,
  },
  cardActive: {
    width: 76,
    height: 96,
    backgroundColor: colors.primaryContainer,
    borderColor: colors.primaryContainer,
    ...shadows.accent,
  },
  weekday: {
    ...type.labelSm,
    fontSize: 9,
    textTransform: 'uppercase',
    color: colors.secondary,
  },
  weekdayActive: {
    color: colors.onPrimaryFixed,
  },
  date: {
    marginTop: 3,
    fontSize: 17,
    lineHeight: 21,
    fontFamily: type.headlineSm.fontFamily,
    color: colors.onSurface,
  },
  dateActive: {
    fontSize: 22,
    lineHeight: 26,
    color: colors.onPrimaryFixed,
  },
  dot: {
    width: 5,
    height: 5,
    borderRadius: radii.pill,
    marginTop: 4,
    backgroundColor: 'transparent',
  },
  dotActive: {
    backgroundColor: colors.onPrimaryFixed,
  },
  pressed: {
    opacity: 0.8,
  },
});
