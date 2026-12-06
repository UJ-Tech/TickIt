import { useRouter } from 'expo-router';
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

import { ScreenFade, SyncPill } from '../components/warm';
import DateTimeSheet, {
  clockLabel,
  dateLabel,
} from '../components/warm/DateTimeSheet';
import { RECURRENCE_OPTIONS } from '../data/recurrence';
import { ordinalToDateInfo, TODAY_ORDINAL } from '../data/tasks';
import { addTask, retrySync, useTasks } from '../store/tasks';
import { hydrateMembers, useMembers } from '../store/members';
import { useProfile } from '../store/profile';
import { scheduleTaskReminder } from '../store/reminders';
import { useWorkspace } from '../store/workspace';
import { colors, radii, shadows, spacing, type } from '../theme/tokens';

const QUICK_DAYS = [
  { key: 'today', label: 'Today', ordinal: TODAY_ORDINAL },
  { key: 'tomorrow', label: 'Tomorrow', ordinal: TODAY_ORDINAL + 1 },
];

/** Next quarter hour, kept inside a normal working day. */
function defaultStartMinutes() {
  const now = new Date();
  const rounded = Math.ceil((now.getHours() * 60 + now.getMinutes()) / 15) * 15;
  return Math.max(8 * 60, Math.min(20 * 60, rounded));
}

const PRIORITIES = [
  { key: 'urgent', label: 'P0 Urgent' },
  { key: 'high', label: 'P1 High' },
  { key: 'normal', label: 'P2 Normal' },
  { key: 'low', label: 'P3 Low' },
];

const COMMON_TASKS = [
  { title: 'Plan my day', notes: 'Choose the three outcomes that matter most.', duration: 15 },
  { title: 'Review inbox', notes: 'Clear quick replies and capture follow-up tasks.', duration: 15 },
  { title: 'Deep work', notes: 'Protect this block for one focused outcome.', duration: 90 },
];

const priorityLabel = (value) =>
  PRIORITIES.find((option) => option.key === value)?.label || 'P2 Normal';

const KINDS = [
  { key: 'focus', label: 'Task / Focus' },
  { key: 'meeting', label: 'Meeting' },
  { key: 'deadline', label: 'Deadline' },
];

const REMINDERS = [
  { value: 0, label: 'Off' },
  { value: 15, label: '15 min' },
  { value: 60, label: '1 hour' },
  { value: 1440, label: '1 day' },
];

function dueAtForReminder(ordinal, start) {
  const info = ordinalToDateInfo(ordinal);
  const date = new Date(info.year, info.month - 1, info.day, 0, 0, 0, 0);
  date.setMinutes(start || 0);
  return date.toISOString();
}

export default function QuickAddScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const { syncState } = useTasks();
  const { id: workspaceId, name: workspaceName, cadence, mode } = useWorkspace();
  const profile = useProfile();
  const { members, ready: membersReady } = useMembers();

  // The workspace focus rhythm is the default block length, so Quick Add and
  // the timer agree on what a "block" means.
  const cadenceMinutes = Number(cadence) || 25;
  const durationOptions = useMemo(
    () => Array.from(new Set([15, 30, 45, 90, cadenceMinutes])).sort((a, b) => a - b),
    [cadenceMinutes],
  );

  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [when, setWhen] = useState(() => ({
    ordinal: TODAY_ORDINAL,
    start: defaultStartMinutes(),
  }));
  const [whenOpen, setWhenOpen] = useState(false);
  const [recurrence, setRecurrence] = useState('none');
  const [duration, setDuration] = useState(cadenceMinutes);
  const [priority, setPriority] = useState('normal');
  const [kind, setKind] = useState('focus');
  const [meetingUrl, setMeetingUrl] = useState('');
  const [location, setLocation] = useState('');
  const [deliverable, setDeliverable] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [assigneeId, setAssigneeId] = useState(null);
  const [reminderMinutes, setReminderMinutes] = useState(0);

  const applyCommonTask = (task) => {
    setTitle(task.title);
    setNotes(task.notes);
    setDuration(task.duration);
    setKind('focus');
    setPriority('normal');
  };

  useEffect(() => {
    if (mode === 'team' && workspaceId) hydrateMembers(workspaceId);
  }, [mode, workspaceId]);

  const canSave = title.trim().length > 0 && !saving;

  const close = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/today');
  };

  const save = async () => {
    if (!canSave) return;

    setSaving(true);
    setSaveError('');

    const metadata = {};
    if (kind === 'meeting') {
      if (meetingUrl.trim()) metadata.meeting_url = meetingUrl.trim();
      if (location.trim()) metadata.location = location.trim();
    } else if (kind === 'deadline') {
      if (deliverable.trim()) metadata.deliverable = deliverable.trim();
    }
    if (reminderMinutes > 0) metadata.reminder_minutes = reminderMinutes;

    try {
      const task = await addTask({
        title,
        description: notes,
        ordinal: when.ordinal,
        start: when.start,
        deepMinutes: duration,
        priority,
        kind,
        recurrence,
        metadata,
        assigneeId,
        workspace: workspaceName,
      });
      void scheduleTaskReminder({
        taskId: task?.id,
        title: title.trim(),
        dueAt: dueAtForReminder(when.ordinal, when.start),
        minutesBefore: reminderMinutes,
      });
      close();
    } catch (error) {
      setSaveError(error?.message || 'Unable to add this task. Please try again.');
      setSaving(false);
    }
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
              paddingBottom: insets.bottom + 112,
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

          <View style={styles.titleCard}>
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
            <Text style={styles.titleHint}>
              Start with a clear outcome. You can add the details below.
            </Text>
            <Text style={styles.commonTaskLabel}>Common task shortcuts · available offline</Text>
            <View style={styles.chipRow}>
              {COMMON_TASKS.map((task) => (
                <Pressable
                  key={task.title}
                  accessibilityRole="button"
                  accessibilityLabel={`Use ${task.title} task template`}
                  onPress={() => applyCommonTask(task)}
                  style={({ pressed }) => [styles.chip, pressed && styles.pressed]}
                >
                  <Text style={styles.chipText}>{task.title}</Text>
                </Pressable>
              ))}
            </View>
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>TYPE</Text>
            <View style={styles.chipRow}>
              {KINDS.map((option) => {
                const active = option.key === kind;
                return (
                  <Pressable
                    key={option.key}
                    accessibilityRole="button"
                    accessibilityLabel={option.label}
                    accessibilityState={{ selected: active }}
                    onPress={() => setKind(option.key)}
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

          {kind === 'meeting' ? (
            <View style={styles.field}>
              <Text style={styles.label}>MEETING LINK &amp; LOCATION</Text>
              <TextInput
                accessibilityLabel="Meeting link"
                value={meetingUrl}
                onChangeText={setMeetingUrl}
                placeholder="https://meet.google.com/..."
                placeholderTextColor={colors.secondary}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="url"
                style={styles.titleInput}
              />
              <TextInput
                accessibilityLabel="Meeting location"
                value={location}
                onChangeText={setLocation}
                placeholder="Room or call note (optional)"
                placeholderTextColor={colors.secondary}
                style={[styles.titleInput, { marginTop: spacing.xs }]}
              />
            </View>
          ) : null}

          {kind === 'deadline' ? (
            <View style={styles.field}>
              <Text style={styles.label}>DELIVERABLE</Text>
              <TextInput
                accessibilityLabel="Deadline deliverable"
                value={deliverable}
                onChangeText={setDeliverable}
                placeholder="What must be shipped or approved?"
                placeholderTextColor={colors.secondary}
                style={styles.titleInput}
              />
            </View>
          ) : null}

          <View style={styles.field}>
            <Text style={styles.label}>WHEN</Text>
            <View style={styles.chipRow}>
              {QUICK_DAYS.map((option) => {
                const active = when.ordinal === option.ordinal;
                return (
                  <Pressable
                    key={option.key}
                    accessibilityRole="button"
                    accessibilityLabel={option.label}
                    accessibilityState={{ selected: active }}
                    onPress={() => setWhen((prev) => ({ ...prev, ordinal: option.ordinal }))}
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

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Pick another date and time"
                onPress={() => setWhenOpen(true)}
                style={({ pressed }) => [styles.chip, pressed && styles.pressed]}
              >
                <Text style={styles.chipText}>Pick a date…</Text>
              </Pressable>
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Change date and time"
              onPress={() => setWhenOpen(true)}
              style={({ pressed }) => [
                styles.whenRow,
                pressed && styles.pressed,
              ]}
            >
              <View style={styles.whenPill}>
                <Text style={styles.whenDate}>{dateLabel(when.ordinal)}</Text>
                <Text style={styles.whenTime}>{clockLabel(when.start)}</Text>
              </View>
              <Text style={styles.whenEdit}>Change</Text>
            </Pressable>
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>REPEAT</Text>
            <View style={styles.chipRow}>
              {RECURRENCE_OPTIONS.map((option) => {
                const active = option.key === recurrence;
                return (
                  <Pressable
                    key={option.key}
                    accessibilityRole="button"
                    accessibilityLabel={option.label}
                    accessibilityState={{ selected: active }}
                    onPress={() => setRecurrence(option.key)}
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
            {recurrence !== 'none' ? (
              <Text style={styles.repeatHint}>
                Finishing one adds the next one automatically.
              </Text>
            ) : null}
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>REMINDER</Text>
            <Text style={styles.memberHint}>
              Send a local reminder on this device before the task is due.
            </Text>
            <View style={styles.chipRow}>
              {REMINDERS.map((option) => {
                const active = reminderMinutes === option.value;
                return (
                  <Pressable
                    key={option.value}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: active }}
                    onPress={() => setReminderMinutes(option.value)}
                    style={({ pressed }) => [
                      styles.chip,
                      active && styles.chipActive,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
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
              {durationOptions.map((minutes) => {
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

          {mode === 'team' ? (
            <View style={styles.field}>
              <Text style={styles.label}>ASSIGN TO</Text>
              <Text style={styles.memberHint}>
                {membersReady
                  ? 'Pick an active teammate, or leave it unassigned for the team.'
                  : 'Loading active teammates…'}
              </Text>
              <View style={styles.memberGrid}>
                <Pressable
                  accessibilityRole="radio"
                  accessibilityState={{ selected: !assigneeId }}
                  onPress={() => setAssigneeId(null)}
                  style={({ pressed }) => [
                    styles.memberChip,
                    !assigneeId && styles.memberChipActive,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={[styles.memberChipText, !assigneeId && styles.memberChipTextActive]}>
                    Unassigned
                  </Text>
                </Pressable>
                {members.map((member) => {
                  const active = assigneeId === member.id;
                  return (
                    <Pressable
                      key={member.id}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: active }}
                      onPress={() => setAssigneeId(member.id)}
                      style={({ pressed }) => [
                        styles.memberChip,
                        active && styles.memberChipActive,
                        pressed && styles.pressed,
                      ]}
                    >
                      <Text style={[styles.memberChipText, active && styles.memberChipTextActive]}>
                        {member.id === profile.id ? 'You' : member.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}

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
              {dateLabel(when.ordinal)} · {clockLabel(when.start)} · {duration}m ·{' '}
              {priorityLabel(priority)} · {workspaceName}
            </Text>
          </View>
          {saveError ? <Text style={styles.saveError}>{saveError}</Text> : null}
        </ScrollView>

        <View
          style={[
            styles.footer,
            { paddingBottom: Math.max(insets.bottom, spacing.md) },
          ]}
        >
          <View style={styles.footerCopy}>
            <View style={styles.footerStatusRow}>
              <View style={styles.footerDot} />
              <Text style={styles.footerTitle} numberOfLines={1}>
                {workspaceName}
              </Text>
            </View>
            <Text style={styles.footerHint}>
              Saved locally first, then synced.
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Add task"
            accessibilityState={{ disabled: !canSave, busy: saving }}
            disabled={!canSave}
            onPress={save}
            style={({ pressed }) => [
              styles.addBtn,
              !canSave && styles.addBtnDisabled,
              pressed && canSave && styles.btnPressed,
            ]}
          >
            <Text style={styles.addText}>{saving ? 'Adding…' : 'Add task'}</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>

      {whenOpen ? (
        <DateTimeSheet
          ordinal={when.ordinal}
          start={when.start}
          onClose={() => setWhenOpen(false)}
          onConfirm={(next) => {
            setWhen(next);
            setWhenOpen(false);
          }}
        />
      ) : null}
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
  titleCard: {
    gap: spacing.sm,
    padding: spacing.lg,
    borderRadius: radii.xl,
    backgroundColor: colors.surfaceContainerLow,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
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
    minHeight: 58,
    borderRadius: radii.lg,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
    ...shadows.chip,
  },
  titleHint: {
    ...type.bodySm,
    fontSize: 10.5,
    color: colors.secondary,
  },
  commonTaskLabel: {
    ...type.labelSm,
    marginTop: spacing.sm,
    marginBottom: spacing.xs,
    color: colors.secondary,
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
    minHeight: 40,
    paddingHorizontal: spacing.lg,
    justifyContent: 'center',
    paddingVertical: 8,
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
  memberHint: {
    ...type.bodySm,
    fontSize: 10.5,
    lineHeight: 15,
    color: colors.secondary,
  },
  memberGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  memberChip: {
    minHeight: 38,
    maxWidth: '100%',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
  },
  memberChipActive: {
    backgroundColor: colors.inverseSurface,
    borderColor: colors.inverseSurface,
  },
  memberChipText: {
    ...type.labelMd,
    fontSize: 10.5,
    color: colors.onSurface,
  },
  memberChipTextActive: {
    color: colors.white,
  },
  whenRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radii.lg,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
  },
  whenPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flex: 1,
  },
  whenDate: {
    ...type.labelLg,
    fontSize: 12,
    flexShrink: 1,
  },
  whenTime: {
    ...type.labelSm,
    fontSize: 10,
    color: colors.secondary,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainer,
  },
  whenEdit: {
    ...type.labelMd,
    fontSize: 10,
    color: colors.primaryDark,
  },
  repeatHint: {
    ...type.bodySm,
    fontSize: 10,
    color: colors.secondary,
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
  saveError: {
    ...type.bodySm,
    fontSize: 11,
    color: '#ba1a1a',
    textAlign: 'center',
  },
  footer: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    left: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.outlineSofter,
  },
  footerCopy: {
    flex: 1,
    gap: 2,
  },
  footerStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  footerDot: {
    width: 6,
    height: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.tertiary,
  },
  footerTitle: {
    ...type.labelMd,
    fontSize: 10.5,
    color: colors.onSurface,
    flex: 1,
  },
  footerHint: {
    ...type.bodySm,
    fontSize: 9,
    color: colors.secondary,
  },
  addBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 108,
    minHeight: 46,
    paddingHorizontal: spacing.lg,
    paddingVertical: 12,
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
  pressed: {
    opacity: 0.7,
  },
  btnPressed: {
    transform: [{ scale: 0.98 }],
  },
});
