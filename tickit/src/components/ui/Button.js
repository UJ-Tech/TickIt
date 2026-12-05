import { Pressable, StyleSheet, Text } from 'react-native';
import { colors, radius, spacing, typography } from '../../theme';

// Reusable pill-shaped button for Tickit.
// Variants: 'primary' (amber), 'secondary' (white outline), 'dark' (obsidian).
export default function Button({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  leftIcon,
  rightIcon,
  style,
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.base,
        styles[variant],
        pressed && !disabled && styles.pressed,
        disabled && styles.disabled,
        style,
      ]}
    >
      {leftIcon}
      <Text style={[styles.label, styles[`${variant}Label`]]}>
        {label}
      </Text>
      {rightIcon}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    height: 54,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.full,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  primary: {
    backgroundColor: colors.primary,
  },
  secondary: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  dark: {
    backgroundColor: colors.dark,
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.98 }],
  },
  disabled: {
    opacity: 0.5,
  },
  label: {
    ...typography.labelLg,
  },
  primaryLabel: {
    color: colors.dark,
  },
  secondaryLabel: {
    color: colors.text,
  },
  darkLabel: {
    color: colors.textOnDark,
  },
});