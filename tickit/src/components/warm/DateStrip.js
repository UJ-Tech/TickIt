import { Pressable, StyleSheet, Text, View } from 'react-native';

import { MAX_ORDINAL, ordinalToDateInfo, WEEKDAY_SHORT } from '../../data/tasks';
import { useAccent } from '../../theme/accent';
import { colors, radii, shadows, type } from '../../theme/tokens';

/** Compact five-day selector that keeps the active day centred. */
const WINDOW = 5;

export default function DateStrip({ activeOrdinal, onSelect, total = MAX_ORDINAL + 1 }) {
  const accent = useAccent();
  const lastStart = Math.max(0, total - WINDOW);
  const start = Math.min(
    Math.max(0, activeOrdinal - Math.floor(WINDOW / 2)),
    lastStart,
  );

  const days = Array.from({ length: WINDOW }, (_, index) =>
    ordinalToDateInfo(start + index),
  );

  return (
    <View style={styles.row}>
      {days.map((item) => {
        const isActive = item.ordinal === activeOrdinal;

        return (
          <Pressable
            key={item.key}
            accessibilityRole="button"
            accessibilityLabel={`${WEEKDAY_SHORT[item.weekdayIndex]} ${item.day}`}
            accessibilityState={{ selected: isActive }}
            onPress={() => onSelect?.(item)}
            style={({ pressed }) => [
              styles.item,
              isActive && [
                styles.itemActive,
                {
                  backgroundColor: accent.container,
                  borderColor: accent.container,
                },
              ],
              pressed && styles.pressed,
            ]}
          >
            <Text style={[styles.weekday, isActive && { color: accent.on }]}>
              {WEEKDAY_SHORT[item.weekdayIndex]}
            </Text>
            <Text
              style={[
                styles.day,
                isActive && [styles.dayActive, { color: accent.on }],
              ]}
            >
              {item.day}
            </Text>
            <View
              style={[styles.dot, isActive && { backgroundColor: accent.on }]}
            />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: 8,
  },
  item: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceContainerLow,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
  },
  itemActive: {
    backgroundColor: colors.primaryContainer,
    borderColor: colors.primaryContainer,
    ...shadows.accent,
  },
  pressed: {
    opacity: 0.82,
  },
  weekday: {
    ...type.labelSm,
    fontSize: 8.5,
    textTransform: 'uppercase',
    color: colors.secondary,
  },
  weekdayActive: {
    color: colors.onPrimaryFixed,
  },
  day: {
    marginTop: 1,
    fontSize: 15,
    lineHeight: 19,
    fontFamily: 'PlusJakartaSans_700Bold',
    color: colors.onSurface,
  },
  dayActive: {
    fontSize: 16,
    lineHeight: 20,
    fontFamily: 'PlusJakartaSans_800ExtraBold',
    color: colors.onPrimaryFixed,
  },
  dot: {
    width: 5,
    height: 5,
    borderRadius: radii.pill,
    marginTop: 3,
    backgroundColor: 'transparent',
  },
  dotActive: {
    backgroundColor: colors.onPrimaryFixed,
  },
});
