import { useMemo, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ordinalToDateInfo, WEEKDAY_SHORT } from '../../data/tasks';
import { colors, radii, shadows, spacing, type } from '../../theme/tokens';
import { ChevronGlyph, SearchIcon } from './WarmIcons';

/**
 * In-app search sheet used by Today and Timeline.
 *
 * Searches every task (title, meta, workspace, description) and opens the
 * matching task. Replaces the old wireframe `/search` link.
 */
export default function SearchSheet({ visible, onClose, tasks = [] }) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const inputRef = useRef(null);
  const [query, setQuery] = useState('');

  const handleShow = () => {
    setQuery('');
    requestAnimationFrame(() => inputRef.current?.focus?.());
  };

  const results = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const pool = tasks
      .slice()
      .sort(
        (a, b) =>
          (a.ordinal ?? Number.MAX_SAFE_INTEGER) -
          (b.ordinal ?? Number.MAX_SAFE_INTEGER),
      );
    if (!needle) return pool.slice(0, 6);

    return pool
      .filter((task) =>
        [task.title, task.meta, task.workspace, task.description]
          .filter(Boolean)
          .some((value) => value.toLowerCase().includes(needle)),
      )
      .slice(0, 20);
  }, [query, tasks]);

  const openTask = (task) => {
    onClose?.();
    router.push({ pathname: '/task-focus', params: { id: task.id } });
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      onShow={handleShow}
      statusBarTranslucent
    >
      <KeyboardAvoidingView
        style={styles.fill}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Pressable
          style={styles.backdrop}
          accessibilityLabel="Close search"
          onPress={onClose}
        />

        <View
          style={[
            styles.sheet,
            { paddingBottom: Math.max(insets.bottom, spacing.lg) },
          ]}
        >
          <View style={styles.grabber} />

          <View style={styles.searchRow}>
            <SearchIcon color={colors.secondary} size={17} />
            <TextInput
              ref={inputRef}
              value={query}
              onChangeText={setQuery}
              placeholder="Search tasks, people, workspaces"
              placeholderTextColor={colors.secondary}
              style={styles.input}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="search"
            />
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              style={({ pressed }) => [styles.cancel, pressed && styles.pressed]}
            >
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
          </View>

          <Text style={styles.sectionLabel}>
            {query.trim()
              ? `${results.length} result${results.length === 1 ? '' : 's'}`
              : 'Recent & upcoming'}
          </Text>

          <ScrollView
            style={styles.results}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {results.length === 0 ? (
              <View style={styles.empty}>
                <Text style={styles.emptyTitle}>No matches</Text>
                <Text style={styles.emptySub}>
                  Try a task name, a person, or a workspace.
                </Text>
              </View>
            ) : (
              results.map((task) => {
                const date = ordinalToDateInfo(task.ordinal);
                return (
                  <Pressable
                    key={task.id}
                    accessibilityRole="button"
                    onPress={() => openTask(task)}
                    style={({ pressed }) => [
                      styles.result,
                      pressed && styles.resultPressed,
                    ]}
                  >
                    <View style={styles.resultIcon}>
                      <Text style={styles.resultIconText}>
                        {task.kind === 'meeting' ? '▷' : '✓'}
                      </Text>
                    </View>
                    <View style={styles.flex}>
                      <Text style={styles.resultTitle} numberOfLines={1}>
                        {task.title}
                      </Text>
                      <Text style={styles.resultMeta} numberOfLines={1}>
                        {WEEKDAY_SHORT[date.weekdayIndex]} {date.day} ·{' '}
                        {task.startLabel}
                        {task.workspace ? ` · ${task.workspace}` : ''}
                      </Text>
                    </View>
                    <ChevronGlyph
                      direction="right"
                      color={colors.secondary}
                      size={14}
                    />
                  </Pressable>
                );
              })
            )}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    // Not `StyleSheet.absoluteFillObject`: that helper is missing on React
    // Native 0.88, which left the backdrop in normal flow on Android.
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(26,27,34,0.42)',
  },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.sm,
    maxHeight: '82%',
    ...shadows.floating,
  },
  grabber: {
    alignSelf: 'center',
    width: 42,
    height: 4,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainerHigh,
    marginBottom: spacing.md,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    height: 48,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineFaint,
    ...shadows.chip,
  },
  input: {
    flex: 1,
    fontSize: 14,
    fontFamily: 'PlusJakartaSans_500Medium',
    color: colors.onSurface,
    paddingVertical: 0,
  },
  cancel: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  cancelText: {
    ...type.labelMd,
    color: colors.primary,
  },
  sectionLabel: {
    ...type.labelSm,
    textTransform: 'uppercase',
    color: colors.secondary,
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
    letterSpacing: 0.7,
  },
  results: {
    flexGrow: 0,
  },
  result: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.outlineSofter,
  },
  resultPressed: {
    opacity: 0.6,
  },
  resultIcon: {
    width: 34,
    height: 34,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resultIconText: {
    fontSize: 12,
    color: colors.primary,
    fontFamily: 'PlusJakartaSans_800ExtraBold',
  },
  resultTitle: {
    ...type.labelLg,
    color: colors.onSurface,
  },
  resultMeta: {
    ...type.bodySm,
    color: colors.secondary,
    marginTop: 2,
  },
  empty: {
    paddingVertical: spacing.xxl,
    alignItems: 'center',
  },
  emptyTitle: {
    ...type.headlineSm,
    color: colors.onSurface,
  },
  emptySub: {
    ...type.bodySm,
    color: colors.secondary,
    marginTop: 4,
    textAlign: 'center',
  },
  flex: {
    flex: 1,
    minWidth: 0,
  },
  pressed: {
    opacity: 0.6,
  },
});
