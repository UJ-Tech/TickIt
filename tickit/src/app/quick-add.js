import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ScreenFade, SyncPill } from '../components/warm';
import { TODAY_ORDINAL } from '../data/tasks';
import { addTask, retrySync, useTasks } from '../store/tasks';
import { useWorkspace } from '../store/workspace';
import { colors, radii, shadows, spacing, type } from '../theme/tokens';

const DAY_OPTIONS = [
  { key: 'today', label: 'Today', ordinal: TODAY_ORDINAL },
  { key: 'tomorrow', label: 'Tomorrow', ordinal: TODAY_ORDINAL + 1 },
];

const DURATIONS = [15, 30, 45, 90];

const PRIORITIES = [
  { key: 'normal', label: 'Normal' },
  { key: 'urgent', label: 'Urgent' },
];

export default function QuickAddScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const { syncState } = useTasks();
  const { name: workspaceName } = useWorkspace();

  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [day, setDay] = useState(DAY_OPTIONS[0]);
  const [duration, setDuration] = useState(30);
  const [priority, setPriority] = useState('normal');

  const canSave = title.trim().length > 0;

  const close = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/today');
  };

  const save = () => {
    if (!canSave) return;

    addTask({
      title,
      description: notes,
      ordinal: day.ordinal,
      deepMinutes: duration,
      priority,
      workspace: workspaceName,
    });

    close();
  };

  return (
    <ScreenFade style={styles.root}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[
            styles.content,
            {
              paddingTop: insets.top + 14,
              paddingBottom: insets.bottom + spacing.xxl,
            },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.header}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close quick add"
              onPress={close}
              style={({ pressed }) => [
                styles.closeBtn,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.closeGlyph}>✕</Text>
            </Pressable>

            <View style={styles.headerCopy}>
              <Text style={styles.headerTitle}>Quick Add</Text>
              <Text style={styles.headerSub}>Capture it before it slips</Text>
            </View>

            <SyncPill state={syncState} onRetry={retrySync} />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>WHAT NEEDS DOING?</Text>
            <TextInput
              accessibilityLabel="Task title"
              value={title}
              onChangeText={setTitle}
              placeholder="e.g. Draft the launch checklist"
              placeholderTextColor={colors.secondary}
              style={styles.titleInput}
              autoFocus
              returnKeyType="done"
              onSubmitEditing={save}
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>WHEN</Text>
            <View style={styles.chipRow}>
              {DAY_OPTIONS.map((option) => {
                const active = option.key === day.key;
                return (
                  <Pressable
                    key={option.key}
                    accessibilityRole="button"
                    accessibilityLabel={option.label}
                    accessibilityState={{ selected: active }}
                    onPress={() => setDay(option)}
                    style={({ pressed }) => [
                      styles.chip,
                      active && styles.chipActive,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        active && styles.chipTextActive,
                      ]}
                    >
                      {option.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>FOCUS LENGTH</Text>
            <View style={styles.chipRow}>
              {DURATIONS.map((minutes) => {
                const active = minutes === duration;
                return (
                  <Pressable
                    key={minutes}
                    accessibilityRole="button"
                    accessibilityLabel={`${minutes} minutes`}
                    accessibilityState={{ selected: active }}
                    onPress={() => setDuration(minutes)}
                    style={({ pressed }) => [
                      styles.chip,
                      active && styles.chipActive,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        active && styles.chipTextActive,
                      ]}
                    >
                      {minutes}m
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>PRIORITY</Text>
            <View style={styles.chipRow}>
              {PRIORITIES.map((option) => {
                const active = option.key === priority;
                return (
                  <Pressable
                    key={option.key}
                    accessibilityRole="button"
                    accessibilityLabel={`${option.label} priority`}
                    accessibilityState={{ selected: active }}
                    onPress={() => setPriority(option.key)}
                    style={({ pressed }) => [
                      styles.chip,
                      active && styles.chipActive,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        active && styles.chipTextActive,
                      ]}
                    >
                      {option.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>NOTES (OPTIONAL)</Text>
            <TextInput
              accessibilityLabel="Task notes"
              value={notes}
              onChangeText={setNotes}
              placeholder="Add context, links, or the next step"
              placeholderTextColor={colors.secondary}
              style={styles.notesInput}
              multiline
              textAlignVertical="top"
            />
          </View>

          <View style={styles.summaryCard}>
            <View style={styles.summaryDot} />
            <Text style={styles.summaryText}>
              {day.label} · {duration}m · {priority === 'urgent' ? 'Urgent' : 'Normal'} ·{' '}
              {workspaceName}
            </Text>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Add task"
            accessibilityState={{ disabled: !canSave }}
            disabled={!canSave}
            onPress={save}
            style={({ pressed }) => [
              styles.addBtn,
              !canSave && styles.addBtnDisabled,
              pressed && canSave && styles.btnPressed,
            ]}
          >
            <Text style={styles.addText}>Add Task</Text>
          </Pressable>

          <Text style={styles.offlineNote}>
            Saved locally first, then synced when the workspace is online.
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenFade>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.surface,
  },
  flex: {
    flex: 1,
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: spacing.xl,
    gap: spacing.lg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.sm,
  },
  closeBtn: {
    width: 38,
    height: 38,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineFaint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeGlyph: {
    fontSize: 13,
    color: colors.onSurface,
  },
  headerCopy: {
    flex: 1,
  },
  headerTitle: {
    ...type.headlineSm,
    fontSize: 18,
  },
  headerSub: {
    ...type.bodySm,
    fontSize: 10.5,
    marginTop: 1,
  },
  field: {
    gap: spacing.sm,
  },
  label: {
    ...type.labelSm,
    fontSize: 9,
    letterSpacing: 0.8,
    color: colors.secondary,
  },
  titleInput: {
    ...type.headlineSm,
    fontSize: 18,
    color: colors.onSurface,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
    borderRadius: radii.xl,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
    ...shadows.chip,
  },
  notesInput: {
    ...type.bodySm,
    fontSize: 12,
    lineHeight: 18,
    color: colors.onSurface,
    minHeight: 96,
    padding: spacing.lg,
    borderRadius: radii.xl,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
    ...shadows.chip,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  chip: {
    paddingHorizontal: spacing.lg,
    paddingVertical: 10,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
  },
  chipActive: {
    backgroundColor: colors.inverseSurface,
    borderColor: colors.inverseSurface,
  },
  chipText: {
    ...type.labelMd,
    fontSize: 11,
    color: colors.onSurface,
  },
  chipTextActive: {
    color: colors.white,
  },
  summaryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radii.lg,
    backgroundColor: colors.amberSoft,
  },
  summaryDot: {
    width: 6,
    height: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.primaryContainer,
  },
  summaryText: {
    ...type.labelMd,
    fontSize: 10.5,
    color: colors.onPrimaryContainer,
    flex: 1,
  },
  addBtn: {
    alignItems: 'center',
    paddingVertical: 15,
    borderRadius: radii.pill,
    backgroundColor: colors.primaryContainer,
    ...shadows.accent,
  },
  addBtnDisabled: {
    backgroundColor: colors.surfaceContainerHigh,
    shadowOpacity: 0,
    elevation: 0,
  },
  addText: {
    ...type.labelLg,
    fontSize: 13,
    color: colors.onPrimaryFixed,
  },
  offlineNote: {
    ...type.bodySm,
    fontSize: 9.5,
    textAlign: 'center',
    color: colors.secondary,
  },
  pressed: {
    opacity: 0.7,
  },
  btnPressed: {
    transform: [{ scale: 0.98 }],
  },
});
