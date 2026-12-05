import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radii, shadows, spacing, type } from '../../theme/tokens';

export const DEFAULT_DAYS = [
  { key: 'sun', day: 'Sun', date: '22' },
  { key: 'mon', day: 'Mon', date: '23' },
  { key: 'tue', day: 'Tue', date: '24' },
  { key: 'wed', day: 'Wed', date: '25' },
  { key: 'thu', day: 'Thu', date: '26' },
];

export default function WeekStrip({
  days = DEFAULT_DAYS,
  activeKey = 'tue',
  onSelect,
  style,
}) {
  return (
    <View style={[styles.row, style]}>
      {days.map((item) => {
        const isActive = item.key === activeKey;
        return (
          <Pressable
            key={item.key}
            accessibilityRole="button"
            accessibilityLabel={`${item.day} ${item.date}`}
            accessibilityState={{ selected: isActive }}
            onPress={() => onSelect?.(item.key)}
            style={({ pressed }) => [
              styles.pill,
              isActive && styles.pillActive,
              pressed && styles.pressed,
            ]}
          >
            <Text style={[styles.day, isActive && styles.dayActive]}>
              {item.day}
            </Text>
            <Text style={[styles.date, isActive && styles.dateActive]}>
              {item.date}
            </Text>
            <View style={[styles.dot, !isActive && styles.dotHidden]} />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: spacing.sm,
    width: '100%',
  },
  pill: {
    flex: 1,
    minHeight: 58,
    paddingVertical: spacing.sm,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.chip,
  },
  pillActive: {
    backgroundColor: colors.primaryContainer,
    borderColor: colors.primaryContainer,
    ...shadows.card,
  },
  day: {
    ...type.labelSm,
    textTransform: 'uppercase',
    color: colors.secondary,
  },
  dayActive: {
    color: colors.onPrimaryFixed,
  },
  date: {
    marginTop: 2,
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '700',
    color: colors.onSurface,
  },
  dateActive: {
    color: colors.onPrimaryFixed,
    fontSize: 15,
  },
  dot: {
    width: 5,
    height: 5,
    borderRadius: radii.pill,
    marginTop: 3,
    backgroundColor: colors.onPrimaryFixed,
  },
  dotHidden: {
    backgroundColor: 'transparent',
  },
  pressed: {
    opacity: 0.75,
  },
});
