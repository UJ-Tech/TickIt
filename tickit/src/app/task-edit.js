import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import DateTimeSheet, {
  clockLabel,
  dateLabel,
} from '../components/warm/DateTimeSheet';
import {
  fetchFiles,
  fetchNotes,
  getFileDownloadUrl,
} from '../api/client';
import { permissionsForTask } from '../data/permissions';
import { RECURRENCE_OPTIONS, normalizeRecurrence } from '../data/recurrence';
import { ordinalToDateInfo, TODAY_ORDINAL } from '../data/tasks';
import { scheduleTaskReminder } from '../store/reminders';
import { hydrateTasks, removeTask, updateTask, useTasks } from '../store/tasks';
import { hydrateMembers, useMembers } from '../store/members';
import { useProfile } from '../store/profile';
import { useWorkspace } from '../store/workspace';
import { pickDocument } from '../utils/documentPicker';
import { uploadWorkspaceFile } from '../utils/fileUpload';
import { colors, radii, shadows, spacing, type } from '../theme/tokens';

const PRIORITIES = [
  { key: 'urgent', label: 'P0 Urgent' },
  { key: 'high', label: 'P1 High' },
  { key: 'normal', label: 'P2 Normal' },
  { key: 'low', label: 'P3 Low' },
];

const priorityFor = (value) =>
  PRIORITIES.some((option) => option.key === value) ? value : 'normal';

const KINDS = [
  { key: 'focus', label: 'Task' },
  { key: 'meeting', label: 'Meeting' },
  { key: 'deadline', label: 'Deadline' },
];

const MIN_MINUTES = 15;
const MAX_MINUTES = 240;
const STEP_MINUTES = 15;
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

export default function TaskEditScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { id } = useLocalSearchParams();
  const { tasks } = useTasks();
  const workspace = useWorkspace();
  const profile = useProfile();
  const { members, ready: membersReady, error: membersError } = useMembers();

  const task = useMemo(
    () => tasks.find((item) => item.id === id) ?? null,
    [id, tasks],
  );
  const permissions = useMemo(() => permissionsForTask(task ?? {}), [task]);

  const [seededId, setSeededId] = useState(task?.id ?? null);
  const [title, setTitle] = useState(task?.title ?? '');
  const [description, setDescription] = useState(task?.description ?? '');
  const [priority, setPriority] = useState(() => priorityFor(task?.priority));
  const [kind, setKind] = useState(task?.kind || 'focus');
  const [meetingUrl, setMeetingUrl] = useState(task?.meetingUrl || task?.metadata?.meeting_url || '');
  const [location, setLocation] = useState(task?.location || task?.metadata?.location || '');
  const [deliverable, setDeliverable] = useState(task?.deliverable || task?.metadata?.deliverable || '');
  const [minutes, setMinutes] = useState(task?.deepMinutes || 30);
  const [whenOrdinal, setWhenOrdinal] = useState(task?.ordinal ?? TODAY_ORDINAL);
  const [whenStart, setWhenStart] = useState(task?.start ?? 540);
  const [recurrence, setRecurrence] = useState(
    normalizeRecurrence(task?.recurrence ?? task?.metadata?.recurrence),
  );
  const [whenOpen, setWhenOpen] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [attaching, setAttaching] = useState(false);
  const [attachedFile, setAttachedFile] = useState('');
  const [attachError, setAttachError] = useState('');
  const [attachments, setAttachments] = useState([]);
  const [availableNotes, setAvailableNotes] = useState([]);
  const [assigneeId, setAssigneeId] = useState(task?.assigneeId || null);
  const [linkedNoteId, setLinkedNoteId] = useState(task?.metadata?.linked_note_id || null);
  const [reminderMinutes, setReminderMinutes] = useState(
    Number(task?.metadata?.reminder_minutes) || 0,
  );
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    hydrateTasks();
  }, []);

  useEffect(() => {
    if (workspace.mode !== 'team' || !workspace.id) return;
    hydrateMembers(workspace.id);
  }, [workspace.id, workspace.mode]);

  useEffect(() => {
    let active = true;
    if (!workspace.id || !task?.source) return undefined;

    Promise.all([
      fetchNotes(workspace.id).catch(() => ({ notes: [] })),
      fetchFiles(workspace.id).catch(() => ({ files: [] })),
    ]).then(([notesResult, filesResult]) => {
      if (!active) return;
      setAvailableNotes(notesResult?.notes || []);
      setAttachments(
        (filesResult?.files || []).filter((file) => file.task_id === task.id),
      );
    });

    return () => {
      active = false;
    };
  }, [workspace.id, task?.id, task?.source]);

  // Seed the form the first time a task becomes available. Adjusting state
  // during render keeps the fields in sync in the same paint, and because it
  // keys on the id it does not overwrite edits when the store re-emits.
  if (task && task.id !== seededId) {
    setSeededId(task.id);
    setTitle(task.title ?? '');
    setDescription(task.description ?? '');
    setPriority(priorityFor(task.priority));
    setKind(task.kind || 'focus');
    setMeetingUrl(task.meetingUrl || task.metadata?.meeting_url || '');
    setLocation(task.location || task.metadata?.location || '');
    setDeliverable(task.deliverable || task.metadata?.deliverable || '');
    setMinutes(task.deepMinutes || 30);
    setWhenOrdinal(task.ordinal ?? TODAY_ORDINAL);
    setWhenStart(task.start ?? 540);
    setRecurrence(normalizeRecurrence(task.recurrence ?? task.metadata?.recurrence));
    setAssigneeId(task.assigneeId || null);
    setLinkedNoteId(task.metadata?.linked_note_id || null);
    setReminderMinutes(Number(task.metadata?.reminder_minutes) || 0);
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

    const metadata = { ...(task.metadata || {}) };
    if (linkedNoteId) metadata.linked_note_id = linkedNoteId;
    else delete metadata.linked_note_id;
    if (reminderMinutes > 0) metadata.reminder_minutes = reminderMinutes;
    else delete metadata.reminder_minutes;
    if (kind === 'meeting') {
      metadata.meeting_url = meetingUrl.trim() || null;
      metadata.location = location.trim() || null;
    } else if (kind === 'deadline') {
      metadata.deliverable = deliverable.trim() || null;
    }

    updateTask(task.id, {
      title: title.trim() || 'Untitled task',
      description: description.trim(),
      priority,
      kind,
      metadata,
      meetingUrl: metadata.meeting_url || '',
      location: metadata.location || '',
      deliverable: metadata.deliverable || '',
      deepMinutes: minutes,
      ordinal: whenOrdinal,
      start: whenStart,
      recurrence,
      assigneeId,
    });
    void scheduleTaskReminder({
      taskId: task.id,
      title: title.trim() || task.title,
      dueAt: dueAtForReminder(whenOrdinal, whenStart),
      minutesBefore: reminderMinutes,
    });
    close();
  };

  const attachFile = async () => {
    if (!workspace.id || !task || task.source !== 'remote' || attaching) return;

    setAttaching(true);
    setAttachError('');
    setAttachedFile('');

    const picked = await pickDocument();

    if (picked.cancelled) {
      setAttaching(false);
      return;
    }

    if (picked.error) {
      setAttachError(picked.error);
      setAttaching(false);
      return;
    }

    try {
      const data = await uploadWorkspaceFile(workspace.id, picked.asset, {
        task_id: task.id,
      });

      const file = data?.file;
      setAttachedFile(file?.file_name || picked.asset.file_name);
      if (file) setAttachments((previous) => [file, ...previous]);
    } catch (fileError) {
      setAttachError(fileError?.message || 'Unable to attach the file.');
    } finally {
      setAttaching(false);
    }
  };

  const openAttachment = async (file) => {
    if (!workspace.id) return;
    try {
      const data = await getFileDownloadUrl(workspace.id, file.id);
      if (!data?.signedUrl) throw new Error('The download link was unavailable.');
      await Linking.openURL(data.signedUrl);
    } catch (fileError) {
      setAttachError(fileError?.message || 'Unable to open the attachment.');
    }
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

              {workspace.mode === 'team' ? (
                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>Assign to</Text>
                  <Text style={styles.fieldHint}>
                    {membersReady
                      ? 'Anyone active in this workspace can be assigned.'
                      : 'Loading workspace members…'}
                  </Text>
                  <View style={styles.memberGrid}>
                    <Pressable
                      accessibilityRole="radio"
                      accessibilityState={{ selected: !assigneeId }}
                      onPress={() => {
                        setAssigneeId(null);
                        setDirty(true);
                      }}
                      style={({ pressed }) => [
                        styles.memberChip,
                        !assigneeId && styles.memberChipActive,
                        pressed && styles.pressed,
                      ]}
                    >
                      <Text style={[styles.memberText, !assigneeId && styles.memberTextActive]}>
                        Unassigned
                      </Text>
                    </Pressable>
                    {members.map((member) => {
                      const active = assigneeId === member.id;
                      const self = member.id === profile.id;
                      return (
                        <Pressable
                          key={member.id}
                          accessibilityRole="radio"
                          accessibilityState={{ selected: active }}
                          onPress={() => {
                            setAssigneeId(member.id);
                            setDirty(true);
                          }}
                          style={({ pressed }) => [
                            styles.memberChip,
                            active && styles.memberChipActive,
                            pressed && styles.pressed,
                          ]}
                        >
                          <Text style={[styles.memberText, active && styles.memberTextActive]}>
                            {self ? 'You' : member.name}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                  {membersError ? <Text style={styles.fieldError}>{membersError}</Text> : null}
                </View>
              ) : null}

              {task.source === 'remote' ? (
                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>Linked note</Text>
                  <Text style={styles.fieldHint}>
                    Keep the brief, decision log, or checklist attached to this task.
                  </Text>
                  <View style={styles.memberGrid}>
                    <Pressable
                      accessibilityRole="radio"
                      accessibilityState={{ selected: !linkedNoteId }}
                      onPress={() => {
                        setLinkedNoteId(null);
                        setDirty(true);
                      }}
                      style={({ pressed }) => [
                        styles.memberChip,
                        !linkedNoteId && styles.memberChipActive,
                        pressed && styles.pressed,
                      ]}
                    >
                      <Text style={[styles.memberText, !linkedNoteId && styles.memberTextActive]}>
                        No linked note
                      </Text>
                    </Pressable>
                    {availableNotes.map((note) => {
                      const active = linkedNoteId === note.id;
                      return (
                        <Pressable
                          key={note.id}
                          accessibilityRole="radio"
                          accessibilityState={{ selected: active }}
                          onPress={() => {
                            setLinkedNoteId(note.id);
                            setDirty(true);
                          }}
                          style={({ pressed }) => [
                            styles.memberChip,
                            active && styles.memberChipActive,
                            pressed && styles.pressed,
                          ]}
                        >
                          <Text style={[styles.memberText, active && styles.memberTextActive]} numberOfLines={1}>
                            {note.title || 'Untitled note'}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              ) : null}

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Type</Text>
                <View style={styles.segmented}>
                  {KINDS.map((item) => {
                    const active = item.key === kind;
                    return (
                      <Pressable
                        key={item.key}
                        accessibilityRole="radio"
                        accessibilityState={{ selected: active }}
                        onPress={() => {
                          setKind(item.key);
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

              {kind === 'meeting' ? (
                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>Meeting Link &amp; Location</Text>
                  <TextInput
                    value={meetingUrl}
                    onChangeText={(value) => {
                      setMeetingUrl(value);
                      setDirty(true);
                    }}
                    placeholder="https://meet.google.com/..."
                    placeholderTextColor={colors.secondary}
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="url"
                    style={styles.input}
                    accessibilityLabel="Meeting link"
                  />
                  <TextInput
                    value={location}
                    onChangeText={(value) => {
                      setLocation(value);
                      setDirty(true);
                    }}
                    placeholder="Room or call note (optional)"
                    placeholderTextColor={colors.secondary}
                    style={[styles.input, { marginTop: spacing.xs }]}
                    accessibilityLabel="Meeting location"
                  />
                  {meetingUrl.trim() ? (
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => Linking.openURL(meetingUrl.trim()).catch(() => {})}
                      style={({ pressed }) => [
                        styles.primaryBtn,
                        { marginTop: spacing.sm },
                        pressed && styles.pressed,
                      ]}
                    >
                      <Text style={styles.primaryBtnText}>Join Meeting</Text>
                    </Pressable>
                  ) : null}
                </View>
              ) : null}

              {kind === 'deadline' ? (
                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>Deliverable</Text>
                  <TextInput
                    value={deliverable}
                    onChangeText={(value) => {
                      setDeliverable(value);
                      setDirty(true);
                    }}
                    placeholder="What must be shipped or approved?"
                    placeholderTextColor={colors.secondary}
                    style={styles.input}
                    accessibilityLabel="Deadline deliverable"
                  />
                </View>
              ) : null}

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
                <Text style={styles.fieldLabel}>When</Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Change date and time"
                  onPress={() => setWhenOpen(true)}
                  style={({ pressed }) => [
                    styles.whenRow,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={styles.whenDate}>{dateLabel(whenOrdinal)}</Text>
                  <Text style={styles.whenTime}>{clockLabel(whenStart)}</Text>
                </Pressable>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Reminder</Text>
                <Text style={styles.fieldHint}>
                  A local notification on this device before the task is due.
                </Text>
                <View style={styles.repeatRow}>
                  {REMINDERS.map((item) => {
                    const active = reminderMinutes === item.value;
                    return (
                      <Pressable
                        key={item.value}
                        accessibilityRole="radio"
                        accessibilityState={{ selected: active }}
                        onPress={() => {
                          setReminderMinutes(item.value);
                          setDirty(true);
                        }}
                        style={({ pressed }) => [
                          styles.repeatSegment,
                          active && styles.segmentActive,
                          pressed && styles.pressed,
                        ]}
                      >
                        <Text style={[styles.repeatText, active && styles.segmentTextActive]}>
                          {item.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Repeat</Text>
                <View style={styles.repeatRow}>
                  {RECURRENCE_OPTIONS.map((item) => {
                    const active = item.key === recurrence;
                    return (
                      <Pressable
                        key={item.key}
                        accessibilityRole="radio"
                        accessibilityState={{ selected: active }}
                        onPress={() => {
                          setRecurrence(item.key);
                          setDirty(true);
                        }}
                        style={({ pressed }) => [
                          styles.repeatSegment,
                          active && styles.segmentActive,
                          pressed && styles.pressed,
                        ]}
                      >
                        <Text
                          style={[
                            styles.repeatText,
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

              {task.source === 'remote' ? (
                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>Attachments</Text>

                  <View style={styles.attachRow}>
                    <View style={styles.attachCopy}>
                      <Text style={styles.attachMeta}>
                        {attachedFile
                          ? `Attached ${attachedFile}`
                          : 'Attach a document to this task.'}
                      </Text>
                    </View>

                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Attach a file to this task"
                      accessibilityState={{ disabled: attaching }}
                      disabled={attaching}
                      onPress={attachFile}
                      style={({ pressed }) => [
                        styles.attachBtn,
                        attaching && styles.stepBtnDisabled,
                        pressed && styles.pressed,
                      ]}
                    >
                      {attaching ? (
                        <Text style={styles.attachBtnText}>Attaching…</Text>
                      ) : (
                        <Text style={styles.attachBtnText}>+ Attach file</Text>
                      )}
                    </Pressable>
                  </View>

                  {attachError ? (
                    <Text style={styles.attachError}>{attachError}</Text>
                  ) : null}

                  {attachments.length > 0 ? (
                    <View style={styles.attachmentList}>
                      {attachments.map((file) => (
                        <Pressable
                          key={file.id}
                          accessibilityRole="link"
                          accessibilityLabel={`Open ${file.file_name}`}
                          onPress={() => openAttachment(file)}
                          style={({ pressed }) => [styles.attachmentRow, pressed && styles.pressed]}
                        >
                          <Ionicons name="document-outline" size={15} color={colors.primary} />
                          <Text style={styles.attachmentName} numberOfLines={1}>{file.file_name}</Text>
                          <Ionicons name="open-outline" size={14} color={colors.secondary} />
                        </Pressable>
                      ))}
                    </View>
                  ) : null}
                </View>
              ) : null}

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

        {whenOpen ? (
          <DateTimeSheet
            ordinal={whenOrdinal}
            start={whenStart}
            onClose={() => setWhenOpen(false)}
            onConfirm={(next) => {
              setWhenOrdinal(next.ordinal);
              setWhenStart(next.start);
              setDirty(true);
              setWhenOpen(false);
            }}
          />
        ) : null}

        {task && permissions.canEdit ? (
          <View
            style={[
              styles.footer,
              { paddingBottom: Math.max(insets.bottom, 12) },
            ]}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                confirmDelete ? 'Confirm delete task' : 'Delete task'
              }
              accessibilityState={{ busy: deleting }}
              disabled={deleting}
              onPress={async () => {
                if (!confirmDelete) {
                  setConfirmDelete(true);
                  return;
                }

                setDeleting(true);
                await removeTask(task.id);
                setDeleting(false);
                close();
              }}
              style={({ pressed }) => [
                styles.deleteTaskBtn,
                confirmDelete && styles.deleteTaskBtnArmed,
                pressed && styles.pressed,
              ]}
            >
              <Text
                style={[
                  styles.deleteTaskText,
                  confirmDelete && styles.deleteTaskTextArmed,
                ]}
              >
                {deleting ? 'Deleting…' : confirmDelete ? 'Confirm' : 'Delete'}
              </Text>
            </Pressable>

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
  deleteTaskBtn: {
    minHeight: 46,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff1f0',
  },
  deleteTaskBtnArmed: {
    backgroundColor: '#ba1a1a',
  },
  deleteTaskText: {
    ...type.labelMd,
    fontSize: 11,
    color: '#ba1a1a',
  },
  deleteTaskTextArmed: {
    color: colors.white,
  },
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
  fieldHint: {
    ...type.bodySm,
    fontSize: 11,
    lineHeight: 16,
    color: colors.secondary,
  },
  fieldError: {
    ...type.bodySm,
    fontSize: 10.5,
    color: '#ba1a1a',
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
  whenRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    minHeight: 50,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
    backgroundColor: colors.surfaceContainerLowest,
  },
  whenDate: {
    ...type.labelLg,
    fontSize: 13,
    flexShrink: 1,
  },
  whenTime: {
    ...type.labelSm,
    fontSize: 10,
    color: colors.secondary,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainer,
  },
  repeatRow: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  repeatSegment: {
    flex: 1,
    height: 40,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
    alignItems: 'center',
    justifyContent: 'center',
  },
  repeatText: {
    ...type.labelMd,
    fontSize: 10.5,
    color: colors.onSurface,
  },
  memberGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  memberChip: {
    maxWidth: '100%',
    minHeight: 38,
    paddingHorizontal: spacing.md,
    justifyContent: 'center',
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
  },
  memberChipActive: {
    backgroundColor: colors.inverseSurface,
    borderColor: colors.inverseSurface,
  },
  memberText: {
    ...type.labelMd,
    fontSize: 11,
    color: colors.onSurface,
  },
  memberTextActive: {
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
  attachRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
  },
  attachCopy: {
    flex: 1,
  },
  attachMeta: {
    ...type.bodySm,
    fontSize: 11,
  },
  attachBtn: {
    paddingHorizontal: spacing.md,
    paddingVertical: 9,
    borderRadius: radii.pill,
    backgroundColor: colors.amberSoft,
  },
  attachBtnText: {
    ...type.labelMd,
    fontSize: 10,
    color: colors.primary,
  },
  attachError: {
    ...type.bodySm,
    fontSize: 10.5,
    color: '#ba1a1a',
  },
  attachmentList: {
    gap: spacing.xs,
  },
  attachmentRow: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceContainerLow,
  },
  attachmentName: {
    ...type.labelMd,
    flex: 1,
    fontSize: 11,
    color: colors.onSurface,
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
