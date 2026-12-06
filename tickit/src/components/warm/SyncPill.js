import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radii, spacing, type } from '../../theme/tokens';

const STATES = {
  idle: {
    label: 'Saved locally',
    dot: colors.secondary,
    background: colors.surfaceContainer,
    text: colors.secondary,
  },
  syncing: {
    label: 'Syncing…',
    dot: colors.primaryContainer,
    background: colors.amberSoft,
    text: '#92400e',
  },
  synced: {
    label: 'Synced',
    dot: colors.emerald,
    background: colors.emeraldSoft,
    text: colors.emerald,
  },
  offline: {
    label: 'Offline · saved locally',
    dot: colors.secondary,
    background: colors.surfaceContainer,
    text: colors.secondary,
  },
};

/** Small pill that shows whether the temp API is reachable. */
export default function SyncPill({ state = 'idle', onRetry, style }) {
  const tone = STATES[state] ?? STATES.idle;
  const retryable = state === 'offline' && onRetry;

  const content = (
    <>
      <View style={[styles.dot, { backgroundColor: tone.dot }]} />
      <Text style={[styles.label, { color: tone.text }]} numberOfLines={1}>
        {tone.label}
      </Text>
      {retryable ? <Text style={styles.retry}>Retry</Text> : null}
    </>
  );

  if (retryable) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Retry sync"
        onPress={onRetry}
        style={({ pressed }) => [
          styles.pill,
          { backgroundColor: tone.background },
          style,
          pressed && styles.pressed,
        ]}
      >
        {content}
      </Pressable>
    );
  }

  return (
    <View style={[styles.pill, { backgroundColor: tone.background }, style]}>
      {content}
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: radii.pill,
    maxWidth: 190,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: radii.pill,
  },
  label: {
    ...type.labelSm,
    letterSpacing: 0.2,
    flexShrink: 1,
  },
  retry: {
    ...type.labelSm,
    color: colors.primary,
    textDecorationLine: 'underline',
  },
  pressed: {
    opacity: 0.7,
  },
});
