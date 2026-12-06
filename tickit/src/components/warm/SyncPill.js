import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radii, spacing, type } from '../../theme/tokens';

/**
 * Sync state pill.
 *
 * Only appears when the app is offline and a retry is available. Online and
 * in-flight states stay silent: a persistent "Synced" badge adds noise without
 * telling the user anything they can act on.
 */
export default function SyncPill({ state = 'idle', onRetry, style }) {
  if (state !== 'offline') return null;

  const content = (
    <>
      <View style={styles.icon}>
        <Text style={styles.iconGlyph}>{'✕'}</Text>
      </View>
      <Text style={styles.label} numberOfLines={1}>
        Offline
      </Text>
      {onRetry ? <Text style={styles.retry}>Retry</Text> : null}
    </>
  );

  if (onRetry) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Offline. Retry sync."
        onPress={onRetry}
        style={({ pressed }) => [
          styles.pill,
          style,
          pressed && styles.pressed,
        ]}
      >
        {content}
      </Pressable>
    );
  }

  return <View style={[styles.pill, style]}>{content}</View>;
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainer,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
    maxWidth: 190,
  },
  icon: {
    width: 14,
    height: 14,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainerHighest,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconGlyph: {
    fontSize: 8,
    lineHeight: 10,
    fontWeight: '800',
    color: colors.secondary,
  },
  label: {
    ...type.labelSm,
    letterSpacing: 0.2,
    color: colors.secondary,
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
