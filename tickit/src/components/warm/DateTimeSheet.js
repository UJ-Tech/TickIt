import { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import {
  MAX_ORDINAL,
  monthCellsFor,
  monthMeta,
  ordinalToDateInfo,
  TODAY_ORDINAL,
  WEEKDAY_LONG,
  WEEKDAY_MIN,
} from '../../data/calendar';
import { useAccent } from '../../theme/accent';
import { colors, radii, shadows, spacing, type } from '../../theme/tokens';

const pad = (value) => String(value).padStart(2, '0');

/** `540` → `09:00 AM`. */
export function clockLabel(minutes) {
  const safe = Math.max(0, Math.min(24 * 60 - 1, Math.round(Number(minutes) || 0)));
  const hours24 = Math.floor(safe / 60);
  const rest = safe % 60;
  const suffix = hours24 >= 12 ? 'PM' : 'AM';
  return `${pad(hours24 % 12 || 12)}:${pad(rest)} ${suffix}`;
}

export function dateLabel(ordinal) {
  const info = ordinalToDateInfo(ordinal);
  return `${WEEKDAY_LONG[info.weekdayIndex]} ${info.day} ${info.monthShort}`;
}

const QUICK_TIMES = [8 * 60, 9 * 60, 12 * 60, 14 * 60, 17 * 60];
const STEP = 15;

/**
 * Calendar + time picker.
 *
 * Replaces the old Today/Tomorrow chips: any day in the planning window can be
 * chosen from a real month grid, and the block gets a start time instead of
 * silently defaulting to 09:00.
 */
export default function DateTimeSheet({
  ordinal = TODAY_ORDINAL,
  start = 540,
  onClose,
  onConfirm,
}) {
  const accent = useAccent();
  const initial = ordinalToDateInfo(ordinal);

  const [meta, setMeta] = useState(() =>
    monthMeta(initial.year, initial.month - 1),
  );
  const [selectedOrdinal, setSelectedOrdinal] = useState(ordinal);
  const [startMinutes, setStartMinutes] = useState(start);

  const cells = useMemo(() => monthCellsFor(meta), [meta]);

  const shiftMonth = (delta) => {
    const target = new Date(meta.year, meta.month - 1 + delta, 1);
    const next = monthMeta(target.getFullYear(), target.getMonth());
    // A selectable month may overlap either boundary; block only months that
    // sit entirely outside the planning window. This keeps the final Sunday
    // and Saturday cells in their actual columns rather than clipping a week.
    if (next.lastOrdinal < 0 || next.firstOrdinal > MAX_ORDINAL) return;
    setMeta(next);
  };

  const shiftTime = (delta) =>
    setStartMinutes((value) =>
      Math.max(0, Math.min(24 * 60 - STEP, value + delta)),
    );

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={styles.backdrop}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close date picker"
          style={styles.backdropFill}
          onPress={onClose}
        />

        <View style={styles.sheet}>
          <View style={styles.grabber} />

          <ScrollView
            showsVerticalScrollIndicator={false}
            bounces={false}
            contentContainerStyle={styles.sheetContent}
          >
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>When</Text>
            <Text style={styles.sheetSub}>
              {dateLabel(selectedOrdinal)} · {clockLabel(startMinutes)}
            </Text>
          </View>

          <View style={styles.monthRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Previous month"
              onPress={() => shiftMonth(-1)}
              style={({ pressed }) => [styles.monthBtn, pressed && styles.pressed]}
            >
              <Text style={styles.monthGlyph}>‹</Text>
            </Pressable>

            <Text style={styles.monthLabel}>{meta.label}</Text>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Next month"
              onPress={() => shiftMonth(1)}
              style={({ pressed }) => [styles.monthBtn, pressed && styles.pressed]}
            >
              <Text style={styles.monthGlyph}>›</Text>
            </Pressable>
          </View>

          <View style={styles.weekRow}>
            {WEEKDAY_MIN.map((label, index) => (
              <Text key={`${label}-${index}`} style={styles.weekLabel}>
                {label}
              </Text>
            ))}
          </View>

          <View style={styles.grid}>
            {cells.map((cell) => {
              if (cell.blank) {
                return <View key={cell.key} style={styles.cell} />;
              }

              const isSelected = cell.ordinal === selectedOrdinal;
              const isToday = cell.ordinal === TODAY_ORDINAL;

              return (
                <Pressable
                  key={cell.key}
                  accessibilityRole="button"
                  accessibilityLabel={`${cell.day} ${cell.monthShort}`}
                  accessibilityState={{ selected: isSelected, disabled: cell.disabled }}
                  disabled={cell.disabled}
                  onPress={() => setSelectedOrdinal(cell.ordinal)}
                  style={({ pressed }) => [
                    styles.cell,
                    cell.disabled && styles.cellDisabled,
                    pressed && !cell.disabled && styles.pressed,
                  ]}
                >
                  <View
                    style={[
                      styles.dayBubble,
                      isToday && styles.dayBubbleToday,
                      isSelected && {
                        backgroundColor: accent.container,
                        borderColor: accent.container,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.dayText,
                        isSelected && { color: accent.on },
                        cell.disabled && styles.dayTextDisabled,
                      ]}
                    >
                      {cell.day}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.timeRow}>
            <Text style={styles.timeLabel}>Start time</Text>

            <View style={styles.timeStepper}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Earlier start time"
                onPress={() => shiftTime(-STEP)}
                style={({ pressed }) => [styles.stepBtn, pressed && styles.pressed]}
              >
                <Text style={styles.stepGlyph}>−</Text>
              </Pressable>

              <Text style={styles.timeValue}>{clockLabel(startMinutes)}</Text>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Later start time"
                onPress={() => shiftTime(STEP)}
                style={({ pressed }) => [styles.stepBtn, pressed && styles.pressed]}
              >
                <Text style={styles.stepGlyph}>+</Text>
              </Pressable>
            </View>
          </View>

          <View style={styles.quickRow}>
            {QUICK_TIMES.map((minutes) => {
              const active = minutes === startMinutes;
              return (
                <Pressable
                  key={minutes}
                  accessibilityRole="button"
                  accessibilityLabel={clockLabel(minutes)}
                  accessibilityState={{ selected: active }}
                  onPress={() => setStartMinutes(minutes)}
                  style={({ pressed }) => [
                    styles.quickChip,
                    active && { backgroundColor: accent.soft, borderColor: accent.container },
                    pressed && styles.pressed,
                  ]}
                >
                  <Text
                    style={[
                      styles.quickChipText,
                      active && { color: accent.deep },
                    ]}
                  >
                    {clockLabel(minutes)}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Cancel date selection"
              onPress={onClose}
              style={({ pressed }) => [styles.cancelBtn, pressed && styles.pressed]}
            >
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Set date and time"
              onPress={() =>
                onConfirm?.({ ordinal: selectedOrdinal, start: startMinutes })
              }
              style={({ pressed }) => [
                styles.confirmBtn,
                { backgroundColor: accent.container },
                pressed && styles.pressed,
              ]}
            >
              <Text style={[styles.confirmText, { color: accent.on }]}>
                Set {clockLabel(startMinutes)}
              </Text>
            </Pressable>
          </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const CELL = `${100 / 7}%`;

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(24,24,27,0.45)',
  },
  backdropFill: {
    flex: 1,
  },
  sheet: {
    maxHeight: '92%',
    backgroundColor: colors.surface,
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.sm,
    ...shadows.floating,
  },
  sheetContent: {
    gap: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: spacing.xxl,
  },
  grabber: {
    alignSelf: 'center',
    width: 42,
    height: 4,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainerHighest,
  },
  sheetHeader: {
    gap: 2,
  },
  sheetTitle: {
    ...type.headlineSm,
    fontSize: 18,
  },
  sheetSub: {
    ...type.bodySm,
    color: colors.secondary,
  },
  monthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  monthBtn: {
    width: 36,
    height: 36,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineFaint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthGlyph: {
    fontSize: 20,
    lineHeight: 22,
    color: colors.onSurface,
    marginTop: -2,
  },
  monthLabel: {
    ...type.labelLg,
    fontSize: 13,
  },
  weekRow: {
    flexDirection: 'row',
  },
  weekLabel: {
    width: CELL,
    textAlign: 'center',
    ...type.labelSm,
    fontSize: 9,
    color: colors.secondary,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  cell: {
    width: CELL,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cellDisabled: {
    opacity: 0.35,
  },
  dayBubble: {
    width: 34,
    height: 34,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  dayBubbleToday: {
    borderColor: colors.outline,
  },
  dayText: {
    fontFamily: 'PlusJakartaSans_600SemiBold',
    fontSize: 13,
    color: colors.onSurface,
  },
  dayTextDisabled: {
    color: colors.secondary,
  },
  timeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.outlineSofter,
  },
  timeLabel: {
    ...type.labelMd,
    fontSize: 10,
    color: colors.secondary,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  timeStepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  stepBtn: {
    width: 34,
    height: 34,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepGlyph: {
    fontSize: 18,
    lineHeight: 20,
    color: colors.onSurface,
  },
  timeValue: {
    ...type.headlineSm,
    fontSize: 16,
    minWidth: 92,
    textAlign: 'center',
  },
  quickRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  quickChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 7,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
  },
  quickChipText: {
    ...type.labelSm,
    fontSize: 9.5,
    color: colors.secondary,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  cancelBtn: {
    flex: 1,
    height: 48,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceContainerLow,
  },
  cancelText: {
    ...type.labelLg,
    color: colors.secondary,
  },
  confirmBtn: {
    flex: 1.4,
    height: 48,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmText: {
    ...type.labelLg,
  },
  pressed: {
    opacity: 0.72,
  },
});
