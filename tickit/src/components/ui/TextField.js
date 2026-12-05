import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, spacing, typography } from '../../theme';

export default function TextField({
  label,
  rightLabel,
  onRightPress,
  icon,
  error,
  secureTextEntry = false,
  style,
  ...inputProps
}) {
  const [hidden, setHidden] = useState(secureTextEntry);

  return (
    <View style={styles.wrapper}>
      {(label || rightLabel) && (
        <View style={styles.labelRow}>
          {label ? <Text style={styles.label}>{label}</Text> : <View />}
          {rightLabel ? (
            <Pressable onPress={onRightPress} hitSlop={8}>
              <Text style={styles.rightLabel}>{rightLabel}</Text>
            </Pressable>
          ) : null}
        </View>
      )}

      <View style={[styles.inputBox, error && styles.inputBoxError]}>
        {icon ? (
          <Ionicons
            name={icon}
            size={20}
            color={error ? colors.error : colors.textMuted}
            style={styles.leftIcon}
          />
        ) : null}

        <TextInput
          style={[styles.input, style]}
          placeholderTextColor={colors.textLight}
          secureTextEntry={hidden}
          {...inputProps}
        />

        {secureTextEntry ? (
          <Pressable
            onPress={() => setHidden(!hidden)}
            hitSlop={8}
            accessibilityLabel="Toggle password visibility"
          >
            <Ionicons
              name={hidden ? 'eye-outline' : 'eye-off-outline'}
              size={20}
              color={colors.textMuted}
            />
          </Pressable>
        ) : null}
      </View>

      {error ? <Text style={styles.errorText}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: 6,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
  },
  label: {
    ...typography.labelMd,
    color: colors.text,
  },
  rightLabel: {
  ...typography.labelMd,
  color: colors.primaryDark,
},
  inputBox: {
    height: 54,
    borderRadius: radius.full,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
  },
  inputBoxError: {
    borderColor: colors.error,
  },
  leftIcon: {
    marginRight: spacing.sm,
  },
  input: {
    flex: 1,
    ...typography.bodyMd,
    color: colors.text,
  },
  errorText: {
    ...typography.bodySm,
    color: colors.error,
    paddingHorizontal: spacing.sm,
  },
});