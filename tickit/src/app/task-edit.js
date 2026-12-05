import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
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

import { permissionsForTask } from '../data/permissions';
import { hydrateTasks, updateTask, useTasks } from '../store/tasks';
import { colors, radii, shadows, spacing, type } from '../theme/tokens';

const PRIORITIES = [
  { key: 'normal', label: 'Normal' },
  { key: 'urgent', label: 'Urgent' },
];

const MIN_MINUTES = 15;
const MAX_MINUTES = 240;
const STEP_MINUTES = 15;

export default function TaskEditScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { id } = useLocalSearchParams();
  const { tasks } = useTasks();

  const task = useMemo(
    () => tasks.find((item) => item.id === id) ?? null,
    [id, tasks],
  );
  const permissions = useMemo(() => permissionsForTask(task ?? {}), [task]);

  const [seededId, setSeededId] = useState(task?.id ?? null);
  const [title, setTitle] = useState(task?.title ?? '');
  const [description, setDescription] = useState(task?.description ?? '');
  const [priority, setPriority] = useState(
    task?.priority === 'urgent' ? 'urgent' : 'normal',
  );
  const [minutes, setMinutes] = useState(task?.deepMinutes || 30);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    hydrateTasks();
  }, []);

  // Seed the form the first time a task becomes available. Adjusting state
  // during render keeps the fields in sync in the same paint, and because it
  // keys on the id it does not overwrite edits when the store re-emits.
  if (task && task.id !== seededId) {
    setSeededId(task.id);
    setTitle(task.title ?? '');
    setDescription(task.description ?? '');
    setPriority(task.priority === 'urgent' ? 'urgent' : 'normal');
    setMinutes(task.deepMinutes || 30);
    setDirty(false);
  }

  const close = () => {
    if (router.canGoBack?.()) {
      router.back();
    } else {
      router.replace('/today');
    }
  };

  const save = () => {
    if (!task || !permissions.canEdit) return;

    updateTask(task.id, {
      title: title.trim() || 'Untitled task',
      description: description.trim() || task.description,
      priority,
      deepMinutes: minutes,
    });
    close();
  };

  const stepMinutes = (direction) =>
    setMinutes((value) => {
      setDirty(true);
      const next = value + direction * STEP_MINUTES;
      return Math.max(MIN_MINUTES, Math.min(MAX_MINUTES, next));
    });

  return (
    <View style={styles.root}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[
            styles.content,
            {
              paddingTop: insets.top + spacing.sm,
              paddingBottom: 120 + insets.bottom,
            },
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.header}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close task editor"
              onPress={close}
              style={({ pressed }) => [
                styles.headerCircle,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.closeGlyph}>{'✕'}</Text>
            </Pressable>

            <Text style={styles.headerTitle}>Edit task</Text>

            <View style={styles.headerCircle} />
          </View>

          {!task ? (
            <View style={[styles.lockedCard, shadows.card]}>
              <View style={styles.lockedIcon}>
                <Ionicons
                  name="alert-circle-outline"
                  size={20}
                  color={colors.primary}
                />
              </View>
              <Text style={styles.lockedTitle}>Task not found</Text>
              <Text style={styles.lockedBody}>
                This task may have been removed or moved to another workspace.
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={close}
                style={({ pressed }) => [
                  styles.primaryBtn,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.primaryBtnText}>Back to timeline</Text>
              </Pressable>
            </View>
          ) : !permissions.canEdit ? (
            <View style={[styles.lockedCard, shadows.card]}>
              <View style={styles.lockedIcon}>
                <Ionicons
                  name="lock-closed"
                  size={18}
                  color={colors.primary}
                />
              </View>
              <Text style={styles.lockedTitle}>View only</Text>
              <Text style={styles.lockedBody}>
                {permissions.editBlockedReason}
              </Text>

              <View style={styles.detailBox}>
                <Text style={styles.detailLabel}>Task</Text>
                <Text style={styles.detailValue}>{task.title}</Text>

                <Text style={styles.detailLabel}>Assigned to</Text>
                <Text style={styles.detailValue}>
                  {permissions.assignedToMe
                    ? 'You'
                    : task.assigneeId || 'Someone else'}
                </Text>

                {permissions.needsApproval ? (
                  <>
                    <Text style={styles.detailLabel}>Approval</Text>
                    <Text style={styles.detailValue}>
                      {permissions.isApprover
                        ? 'Waiting on your approval'
                        : `Waiting on ${permissions.approverName || 'the approver'}`}
                    </Text>
                  </>
                ) : null}
              </View>

              <Pressable
                accessibilityRole="button"
                onPress={close}
                style={({ pressed }) => [
                  styles.primaryBtn,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.primaryBtnText}>Back to timeline</Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.form}>
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Task title</Text>
                <TextInput
                  value={title}
                  onChangeText={(value) => {
                    setTitle(value);
                    setDirty(true);
                  }}
                  placeholder="What needs doing?"
                  placeholderTextColor={colors.secondary}
                  style={styles.input}
                  returnKeyType="done"
                  accessibilityLabel="Task title"
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Notes</Text>
                <TextInput
                  value={description}
                  onChangeText={(value) => {
                    setDescription(value);
                    setDirty(true);
                  }}
                  placeholder="Add context, links, or a definition of done."
                  placeholderTextColor={colors.secondary}
                  style={[styles.input, styles.notesInput]}
                  multiline
                  textAlignVertical="top"
                  accessibilityLabel="Task notes"
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Priority</Text>
                <View style={styles.segmented}>
                  {PRIORITIES.map((item) => {
                    const active = item.key === priority;
                    return (
                      <Pressable
                        key={item.key}
                        accessibilityRole="radio"
                        accessibilityState={{ selected: active }}
                        onPress={() => {
                          setPriority(item.key);
                          setDirty(true);
                        }}
                        style={({ pressed }) => [
                          styles.segment,
                          active && styles.segmentActive,
                          pressed && styles.pressed,
                        ]}
                      >
                        <Text
                          style={[
                            styles.segmentText,
                            active && styles.segmentTextActive,
                          ]}
                        >
                          {item.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Focus block</Text>
                <View style={styles.stepper}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Remove fifteen minutes"
                    disabled={minutes <= MIN_MINUTES}
                    onPress={() => stepMinutes(-1)}
                    style={({ pressed }) => [
                      styles.stepBtn,
                      minutes <= MIN_MINUTES && styles.stepBtnDisabled,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text style={styles.stepGlyph}>−</Text>
                  </Pressable>

                  <Text style={styles.stepValue}>{minutes} min</Text>

                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Add fifteen minutes"
                    disabled={minutes >= MAX_MINUTES}
                    onPress={() => stepMinutes(1)}
                    style={({ pressed }) => [
                      styles.stepBtn,
                      minutes >= MAX_MINUTES && styles.stepBtnDisabled,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text style={styles.stepGlyph}>+</Text>
                  </Pressable>
                </View>
              </View>

              <View style={styles.accessNote}>
                <Ionicons
                  name={
                    permissions.needsApproval
                      ? 'shield-checkmark-outline'
                      : 'person-outline'
                  }
                  size={15}
                  color={colors.secondary}
                />
                <Text style={styles.accessText}>
                  {permissions.needsApproval
                    ? permissions.canApprove
                      ? 'You are the approver on this request.'
                      : `You own this task. Approval sits with ${permissions.approverName || 'someone else'}.`
                    : 'Assigned to you · you can edit this task.'}
                </Text>
              </View>
            </View>
          )}
        </ScrollView>

        {task && permissions.canEdit ? (
          <View
            style={[
              styles.footer,
              { paddingBottom: Math.max(insets.bottom, 12) },
            ]}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Cancel edit"
              onPress={close}
              style={({ pressed }) => [
                styles.secondaryBtn,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.secondaryBtnText}>Cancel</Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Save task changes"
              onPress={save}
              style={({ pressed }) => [
                styles.primaryBtn,
                styles.saveBtn,
                !dirty && styles.saveBtnIdle,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.primaryBtnText}>Save changes</Text>
            </Pressable>
          </View>
        ) : null}
      </KeyboardAvoidingView>
    </View>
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
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.xl,
  },
  headerCircle: {
    width: 38,
    height: 38,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeGlyph: {
    fontSize: 15,
    color: colors.onSurface,
  },
  headerTitle: {
    ...type.headlineSm,
    fontSize: 17,
  },
  form: {
    gap: spacing.lg,
  },
  fieldGroup: {
    gap: spacing.sm,
  },
  fieldLabel: {
    ...type.labelMd,
    fontSize: 11,
    color: colors.secondary,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  input: {
    minHeight: 50,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
    backgroundColor: colors.surfaceContainerLowest,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    fontFamily: 'PlusJakartaSans_500Medium',
    fontSize: 14,
    color: colors.onSurface,
  },
  notesInput: {
    minHeight: 120,
    paddingTop: spacing.md,
  },
  segmented: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  segment: {
    flex: 1,
    height: 44,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentActive: {
    backgroundColor: colors.inverseSurface,
    borderColor: colors.inverseSurface,
  },
  segmentText: {
    ...type.labelLg,
    fontSize: 13,
    color: colors.onSurface,
  },
  segmentTextActive: {
    color: colors.white,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.sm,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
  },
  stepBtn: {
    width: 40,
    height: 40,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnDisabled: {
    opacity: 0.4,
  },
  stepGlyph: {
    fontSize: 20,
    color: colors.onSurface,
    lineHeight: 24,
  },
  stepValue: {
    ...type.labelLg,
    fontSize: 14,
  },
  accessNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceContainerLow,
  },
  accessText: {
    ...type.bodySm,
    flex: 1,
    fontSize: 11.5,
    lineHeight: 16,
  },
  lockedCard: {
    borderRadius: radii.xl,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
    padding: spacing.xl,
    gap: spacing.md,
  },
  lockedIcon: {
    width: 44,
    height: 44,
    borderRadius: radii.pill,
    backgroundColor: colors.amberSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lockedTitle: {
    ...type.headlineSm,
    fontSize: 19,
  },
  lockedBody: {
    ...type.bodySm,
    fontSize: 12.5,
    lineHeight: 18,
  },
  detailBox: {
    gap: 3,
    padding: spacing.lg,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceContainerLow,
  },
  detailLabel: {
    ...type.labelSm,
    fontSize: 9.5,
    letterSpacing: 0.6,
    color: colors.secondary,
    marginTop: spacing.sm,
  },
  detailValue: {
    ...type.labelMd,
    fontSize: 12.5,
    color: colors.onSurface,
  },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.outlineSofter,
  },
  primaryBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
    paddingVertical: 14,
    borderRadius: radii.pill,
    backgroundColor: colors.primaryContainer,
    ...shadows.accent,
  },
  primaryBtnText: {
    ...type.labelLg,
    fontSize: 13,
    color: colors.onPrimaryFixed,
  },
  saveBtn: {
    flex: 1,
  },
  saveBtnIdle: {
    opacity: 0.55,
    shadowOpacity: 0,
  },
  secondaryBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
    paddingVertical: 14,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainer,
  },
  secondaryBtnText: {
    ...type.labelLg,
    fontSize: 13,
    color: colors.onSurface,
  },
  pressed: {
    opacity: 0.75,
  },
});
