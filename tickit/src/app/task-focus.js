import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';

import { CheckGlyph, ChevronGlyph } from '../components/warm/WarmIcons';
import { useSession } from '../store/session';
import { createTaskComment, fetchTaskComments } from '../api/client';
import { formatDeepMinutes, isDoneStatus, ordinalToDateInfo, TODAY_ORDINAL } from '../data/tasks';
import { hydrateMembers, useMembers } from '../store/members';
import { useProfile } from '../store/profile';
import {
  addFocusMinutes,
  formatFocusClock,
  linkFocusTask,
  resetFocus,
  setFocusCadence,
  skipFocusInterval,
  toggleFocus,
  useFocus,
} from '../store/focus';
import { hydrateTasks, updateTask, useTasks } from '../store/tasks';
import { useWorkspace } from '../store/workspace';
import { useAccent } from '../theme/accent';
import { colors, radii, shadows, spacing, type } from '../theme/tokens';

const INTERVAL_DOTS = [0, 1, 2];
const CADENCE_PRESETS = [25, 45, 50];
const RING_SIZE = 176;
const RING_STROKE = 11;
const RING_RADIUS = (RING_SIZE - RING_STROKE) / 2;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

/** Avatar tints rotate so a team of any size stays visually distinct. */
const MEMBER_TINTS = ['#f9c98a', '#a7e8cc', '#cdbff5', '#f7c8d8', '#bcd6f7'];
const PRIORITY_LABEL = {
  urgent: 'P0 Urgent',
  high: 'P1 High',
  normal: 'P2 Normal',
  medium: 'P2 Normal',
  low: 'P3 Low',
};

const initialsFor = (name) => {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (parts.length === 0) return '?';

  return parts
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');
};

export default function TaskFocusScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { id } = useLocalSearchParams();
  const { tasks } = useTasks();

  // One shared session for the whole app: this screen only reads it.
  const session = useFocus();
  const running = session.running;
  const intervalIndex = session.intervalIndex;

  const sessionUser = useSession();
  const workspace = useWorkspace();
  const accent = useAccent();
  const membersState = useMembers();
  const profile = useProfile();
  const [openCollab, setOpenCollab] = useState(null);
  const [assignOpen, setAssignOpen] = useState(false);
  const [milestonePicker, setMilestonePicker] = useState(null);
  const [comments, setComments] = useState([]);
  const [commentDraft, setCommentDraft] = useState('');
  const [commentBusy, setCommentBusy] = useState(false);
  const [commentError, setCommentError] = useState('');
  const [draftSubtask, setDraftSubtask] = useState('');

  useEffect(() => {
    hydrateTasks();
  }, []);

  useEffect(() => {
    if (workspace.id) hydrateMembers(workspace.id);
  }, [workspace.id]);

  useEffect(() => {
    if (id) linkFocusTask(String(id));
  }, [id]);

  const task = useMemo(
    () =>
      tasks.find((item) => item.id === id) ??
      tasks.find(
        (item) => item.ordinal === TODAY_ORDINAL && item.kind === 'focus',
      ) ??
      tasks[0] ??
      null,
    [id, tasks],
  );

  // Comments live on the server; a demo session has no workspace to post to.
  const taskId = task && !sessionUser.demo && workspace.id ? task.id : null;

  useEffect(() => {
    if (!workspace.id || !taskId) return undefined;

    let active = true;

    // Poll while the task is open so a teammate's comment lands without a
    // manual refresh. A failed poll keeps the comments already on screen.
    const load = () =>
      fetchTaskComments(workspace.id, taskId)
        .then((data) => {
          if (!active) return;
          setComments(Array.isArray(data?.comments) ? data.comments : []);
        })
        .catch(() => {});

    load();
    const timer = setInterval(load, 10000);

    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [workspace.id, taskId]);

  // Nothing in this workspace to focus on (new account): do not invent a task.
  if (!task) {
    return (
      <View style={styles.root}>
        <View style={styles.emptyState}>
          <Text style={styles.emptyTitle}>Nothing to focus on yet</Text>
          <Text style={styles.emptySub}>
            Capture a task first, then open it here to start a focus block.
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back to Today"
            onPress={() => router.replace('/today')}
            style={({ pressed }) => [
              styles.emptyAction,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.emptyActionText}>Back to Today</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  const urgent = task.priority === 'urgent';
  const checklist = Array.isArray(task.metadata?.checklist)
    ? task.metadata.checklist
    : [];
  const doneCount = checklist.filter((item) => item.done).length;
  const nextOpenId = checklist.find((item) => !item.done)?.id ?? null;

  const membersById = new Map(
    membersState.members.map((member) => [member.id, member]),
  );

  // The roster should say "You" for the signed-in person, not the generic
  // fallback the API stores when a profile has no name yet.
  const isSelf = (member) =>
    Boolean(
      member &&
        ((profile.id && member.id === profile.id) ||
          (sessionUser.user?.id && member.id === sessionUser.user.id)),
    );
  const displayName = (member) => {
    if (!member) return '';
    if (isSelf(member)) return 'You';
    if (member.name && member.name !== 'Workspace member') return member.name;
    return 'Teammate';
  };
  const roleLabel = (member) =>
    member?.job_title ||
    {
      owner: 'Workspace owner',
      admin: 'Admin',
      member: 'Member',
    }[member?.role] ||
    'Member';
  const membersLabel = `${membersState.members.length} ${
    membersState.members.length === 1 ? 'member' : 'members'
  }`;

  const assignedMember = membersById.get(task.assigneeId);
  const planItems = checklist.length
    ? checklist
    : [{ id: task.id, label: task.title, done: isDoneStatus(task.status) }];
  const finishedMilestones = planItems.filter((item) => item.done).length;
  const taskProgress = planItems.length
    ? Math.round((finishedMilestones / planItems.length) * 100)
    : 0;
  const collaboratorCards = assignedMember
    ? [{
      id: assignedMember.id,
      initials: initialsFor(assignedMember.name),
      name: displayName(assignedMember),
      role: roleLabel(assignedMember),
      badge: checklist.length
        ? `${finishedMilestones}/${checklist.length} milestones`
        : 'Task owner',
      badgeTone: taskProgress === 100 ? 'emerald' : 'amber',
      tint: MEMBER_TINTS[membersState.members.findIndex((member) => member.id === assignedMember.id) % MEMBER_TINTS.length],
      progress: taskProgress,
      details: planItems.map((item) => ({
        label: item.label,
        done: Boolean(item.done),
        status: item.done ? 'Completed' : 'Open',
      })),
    }]
    : [];
  const plannedDate = task.ordinal == null
    ? 'Unscheduled'
    : (() => {
      const info = ordinalToDateInfo(task.ordinal);
      return `${info.monthShort} ${info.day}`;
    })();

  const persistChecklist = (nextChecklist) =>
    updateTask(task.id, {
      metadata: { ...(task.metadata || {}), checklist: nextChecklist },
    });

  const addSubtask = () => {
    const label = draftSubtask.trim();
    if (!label) return;

    persistChecklist([
      ...checklist,
      { id: `check-${Date.now()}`, label, done: false },
    ]);
    setDraftSubtask('');
  };

  // Assignment is a direct write, not another trip through the editor.
  const assignTask = (memberId) => {
    updateTask(task.id, { assigneeId: memberId || null });
    setAssignOpen(false);
  };

  const assignMilestone = (itemId, memberId) =>
    persistChecklist(
      checklist.map((item) =>
        item.id === itemId
          ? { ...item, assigneeId: memberId || null }
          : item,
      ),
    );

  const postComment = async () => {
    const content = commentDraft.trim();
    if (!content || !taskId || !workspace.id || commentBusy) return;

    setCommentBusy(true);
    setCommentError('');

    try {
      const data = await createTaskComment(workspace.id, taskId, { content });
      if (data?.comment) setComments((prev) => [...prev, data.comment]);
      setCommentDraft('');
    } catch (error) {
      setCommentError(error?.message || 'Unable to post the comment.');
    } finally {
      setCommentBusy(false);
    }
  };

  const isBreak = session.phase === 'break';
  // Elapsed fraction: the ring fills as the block progresses.
  const progress =
    session.total > 0
      ? Math.max(0, Math.min(1, 1 - session.remaining / session.total))
      : 0;
  const ringOffset = RING_CIRCUMFERENCE * (1 - progress);
  const ringColor = isBreak ? colors.tertiary : accent.container;
  const hasStarted = session.running || session.remaining < session.total || session.intervalIndex > 0 || isBreak;
  const primaryLabel = session.running ? 'Pause' : hasStarted ? 'Resume' : 'Start';
  const dockLabel = session.running
    ? isBreak
      ? 'Pause Break'
      : 'Pause Focus'
    : hasStarted
      ? 'Resume Focus'
      : 'Start Focus Session';

  const clock = formatFocusClock(session.remaining);

  const close = () => {
    if (router.canGoBack?.()) {
      router.back();
    } else {
      router.replace('/today');
    }
  };

  const toggleSubtask = (itemId) =>
    persistChecklist(
      checklist.map((item) =>
        item.id === itemId ? { ...item, done: !item.done } : item,
      ),
    );

  const handleToggleSession = () => toggleFocus(task.id);

  const skipInterval = () => skipFocusInterval();

  return (
    <View style={styles.root}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: insets.top + 8,
            paddingBottom: 132 + insets.bottom,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close task focus"
            onPress={close}
            style={({ pressed }) => [
              styles.headerCircle,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.closeGlyph}>{'✕'}</Text>
          </Pressable>

          <Text style={styles.headerTitle}>Task Focus</Text>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Edit task"
            onPress={() =>
              router.push({ pathname: '/task-edit', params: { id: task.id } })
            }
            style={({ pressed }) => [
              styles.headerCircle,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.editGlyph}>Edit</Text>
          </Pressable>
        </View>

        {/* Hero */}
        <View style={[styles.hero, { backgroundColor: accent.soft }]}>
          <View
            style={[
              styles.heroOrb,
              { backgroundColor: accent.container, opacity: 0.18 },
            ]}
          />

          <View style={styles.heroTags}>
            <View style={styles.heroTag}>
              <Text style={[styles.heroTagGlyph, urgent && styles.urgentGlyph]}>
                {urgent ? '!' : '•'}
              </Text>
              <Text style={styles.heroTagText}>
                {urgent ? 'Urgent' : task.kind === 'meeting' ? 'Meeting' : 'Focus'}
                {' • '}
                {task.startLabel}
              </Text>
            </View>
            <View style={[styles.heroTag, styles.heroWorkspaceTag]}>
              <Text style={styles.heroWorkspaceText}>{task.workspace}</Text>
            </View>
          </View>

          <Text style={[styles.heroTitle, { color: accent.deep }]}>
            {task.title}
          </Text>
          <Text style={[styles.heroSub, { color: accent.deep }]}>
            {formatDeepMinutes(task.deepMinutes || 30)} planned • {session.focusMinutes}m focus interval
          </Text>

          <View style={styles.heroFooter}>
            <View style={styles.planMeta}>
              <Text style={styles.planMetaLabel}>DUE</Text>
              <Text style={styles.planMetaValue}>{plannedDate} · {task.startLabel}</Text>
            </View>
            <View style={styles.planMeta}>
              <Text style={styles.planMetaLabel}>PRIORITY</Text>
              <Text style={styles.planMetaValue}>{PRIORITY_LABEL[task.priority] || 'P2 Normal'}</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={assignedMember ? `Assigned to ${displayName(assignedMember)}. Change assignment.` : 'Assign this task'}
              onPress={() => setAssignOpen(true)}
              style={styles.planMeta}
            >
              <Text style={styles.planMetaLabel}>OWNER · CHANGE</Text>
              <Text style={styles.planMetaValue} numberOfLines={1}>{displayName(assignedMember) || 'Unassigned'}</Text>
            </Pressable>
          </View>
        </View>

        {/* Milestones */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionTitleRow}>
              <Text style={styles.sectionTitle}>Milestones & Subtasks</Text>
              <Text style={styles.sectionCount}>
                ({doneCount} of {checklist.length} done)
              </Text>
            </View>
          </View>

          <View style={styles.subtaskStack}>
            {checklist.length === 0 ? (
              <Text style={styles.milestoneEmpty}>
                Break this task into small milestones, then check them off as you go.
              </Text>
            ) : null}
            {checklist.map((item) => {
              const isActive = item.id === nextOpenId;
              const isDone = Boolean(item.done);
              const owner = membersById.get(item.assigneeId);
              const picking = milestonePicker === item.id;

              return (
                <View
                  key={item.id}
                  style={[styles.subtask, isActive && styles.subtaskActive]}
                >
                  {isActive ? <View style={styles.activeRail} /> : null}

                  <View style={styles.subtaskMain}>
                    <View style={styles.subtaskRow}>
                      <Pressable
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: isDone }}
                        accessibilityLabel={item.label}
                        onPress={() => toggleSubtask(item.id)}
                        style={({ pressed }) => [
                          styles.subtaskToggle,
                          pressed && styles.pressed,
                        ]}
                      >
                        <View
                          style={[
                            styles.subtaskCheck,
                            isDone && styles.subtaskCheckDone,
                            isActive && styles.subtaskCheckActive,
                          ]}
                        >
                          {isDone ? (
                            <CheckGlyph color={colors.tertiary} size={13} />
                          ) : (
                            <View
                              style={[
                                styles.subtaskDot,
                                isActive && styles.subtaskDotActive,
                              ]}
                            />
                          )}
                        </View>
                      </Pressable>

                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Milestone ${item.label}`}
                        onPress={() => toggleSubtask(item.id)}
                        style={styles.subtaskBody}
                      >
                        <Text
                          style={[
                            styles.subtaskLabel,
                            isDone && styles.subtaskLabelDone,
                            isActive && styles.subtaskLabelActive,
                          ]}
                          numberOfLines={2}
                        >
                          {item.label}
                        </Text>

                        <Text style={styles.subtaskNote}>
                          {owner ? `${displayName(owner)} · ` : ''}
                          {isDone ? 'Completed' : isActive ? 'Next up' : 'Open'}
                        </Text>
                      </Pressable>

                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Assign milestone ${item.label}`}
                        accessibilityState={{ expanded: picking }}
                        onPress={() =>
                          setMilestonePicker(picking ? null : item.id)
                        }
                        style={({ pressed }) => [
                          styles.milestoneAssign,
                          owner && styles.milestoneAssignSet,
                          pressed && styles.pressed,
                        ]}
                      >
                        <Text
                          style={[
                            styles.milestoneAssignText,
                            owner && styles.milestoneAssignTextSet,
                          ]}
                          numberOfLines={1}
                        >
                          {owner
                            ? isSelf(owner)
                              ? 'You'
                              : initialsFor(owner.name)
                            : 'Assign'}
                        </Text>
                      </Pressable>
                    </View>

                    {picking ? (
                      <View style={styles.milestonePicker}>
                        {membersState.members.map((member) => {
                          const active = item.assigneeId === member.id;
                          return (
                            <Pressable
                              key={member.id}
                              accessibilityRole="button"
                              accessibilityState={{ selected: active }}
                              accessibilityLabel={`Assign ${item.label} to ${displayName(member)}`}
                              onPress={() => {
                                assignMilestone(item.id, member.id);
                                setMilestonePicker(null);
                              }}
                              style={({ pressed }) => [
                                styles.milestonePickerChip,
                                active && styles.milestonePickerChipActive,
                                pressed && styles.pressed,
                              ]}
                            >
                              <Text
                                style={[
                                  styles.milestonePickerText,
                                  active && styles.milestonePickerTextActive,
                                ]}
                              >
                                {displayName(member)}
                              </Text>
                            </Pressable>
                          );
                        })}
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`Unassign milestone ${item.label}`}
                          onPress={() => {
                            assignMilestone(item.id, null);
                            setMilestonePicker(null);
                          }}
                          style={({ pressed }) => [
                            styles.milestonePickerChip,
                            pressed && styles.pressed,
                          ]}
                        >
                          <Text style={styles.milestonePickerText}>
                            Unassign
                          </Text>
                        </Pressable>
                      </View>
                    ) : null}
                  </View>
                </View>
              );
            })}

            <View style={styles.subtaskComposer}>
              <TextInput
                accessibilityLabel="New subtask"
                value={draftSubtask}
                onChangeText={setDraftSubtask}
                onSubmitEditing={addSubtask}
                placeholder="Add a subtask…"
                placeholderTextColor={colors.secondary}
                style={styles.subtaskInput}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Add subtask"
                onPress={addSubtask}
                style={({ pressed }) => [
                  styles.subtaskAdd,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.subtaskAddText}>Add</Text>
              </Pressable>
            </View>
          </View>
        </View>

        {/* Ownership */}
        <View style={styles.panel}>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionTitleRow}>
              <Text style={styles.sectionTitle}>Assigned collaborator</Text>
              <View style={[styles.activeNowPill, !assignedMember && styles.unassignedPill]}>
                <Text style={[styles.activeNowText, !assignedMember && styles.unassignedPillText]}>
                  {assignedMember ? 'Owner set' : 'Unassigned'}
                </Text>
              </View>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={assignedMember ? 'Change task assignment' : 'Assign a teammate'}
              accessibilityState={{ expanded: assignOpen }}
              onPress={() => setAssignOpen((open) => !open)}
              style={({ pressed }) => [styles.addCircle, pressed && styles.pressed]}
            >
              <Text style={styles.addGlyph}>{assignedMember ? '✎' : '+'}</Text>
            </Pressable>
          </View>

          {assignOpen ? (
            <View style={styles.memberPicker}>
              {membersState.members.length === 0 ? (
                <Text style={styles.collabEmpty}>
                  No active teammates in this workspace yet.
                </Text>
              ) : null}
              {membersState.members.map((member) => {
                const active = task.assigneeId === member.id;
                return (
                  <Pressable
                    key={member.id}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    accessibilityLabel={`Assign to ${displayName(member)}`}
                    onPress={() => assignTask(member.id)}
                    style={({ pressed }) => [
                      styles.memberPickerChip,
                      active && styles.memberPickerChipActive,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text
                      style={[
                        styles.memberPickerText,
                        active && styles.memberPickerTextActive,
                      ]}
                    >
                      {displayName(member)}
                    </Text>
                  </Pressable>
                );
              })}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Remove task assignment"
                onPress={() => assignTask(null)}
                style={({ pressed }) => [
                  styles.memberPickerChip,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.memberPickerText}>Unassign</Text>
              </Pressable>
            </View>
          ) : null}

          {collaboratorCards.length === 0 ? (
            <View style={styles.collabEmptyWrap}>
              <Text style={styles.collabEmpty}>
                {membersState.members.length === 0
                  ? 'No teammates are available in this workspace yet.'
                  : task.assigneeId
                    ? 'The assigned person is not an active workspace member. Choose an owner for this task.'
                    : 'This task has no owner yet. Assign it before the team starts work.'}
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => setAssignOpen(true)}
                style={({ pressed }) => [styles.assignButton, pressed && styles.pressed]}
              >
                <Text style={styles.assignButtonText}>Assign owner</Text>
              </Pressable>
            </View>
          ) : (
            collaboratorCards.map((person) => {
              const open = openCollab === person.id;

            return (
              <View key={person.id} style={styles.collabCard}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ expanded: open }}
                  onPress={() => setOpenCollab(open ? null : person.id)}
                  style={({ pressed }) => [
                    styles.collabRow,
                    pressed && styles.pressed,
                  ]}
                >
                  <View
                    style={[styles.collabAvatar, { backgroundColor: person.tint }]}
                  >
                    <Text style={styles.collabInitials}>{person.initials}</Text>
                  </View>

                  <View style={styles.collabBody}>
                    <Text style={styles.collabName} numberOfLines={1}>
                      {person.name}
                    </Text>
                    <Text style={styles.collabRole} numberOfLines={1}>
                      {person.role}
                    </Text>
                  </View>

                  <View
                    style={[
                      styles.collabBadge,
                      person.badgeTone === 'emerald' && styles.collabBadgeEmerald,
                      person.badgeTone === 'neutral' && styles.collabBadgeNeutral,
                    ]}
                  >
                    <Text
                      style={[
                        styles.collabBadgeText,
                        person.badgeTone === 'emerald' &&
                          styles.collabBadgeTextEmerald,
                        person.badgeTone === 'neutral' &&
                          styles.collabBadgeTextNeutral,
                      ]}
                    >
                      {person.badge}
                    </Text>
                  </View>

                  <View style={open ? styles.chevronOpen : null}>
                    <ChevronGlyph
                      direction="down"
                      color={colors.secondary}
                      size={11}
                    />
                  </View>
                </Pressable>

                {open && person.details ? (
                  <View style={styles.collabDetails}>
                    <View style={styles.collabProgressRow}>
                      <Text style={styles.collabProgressLabel}>
                        {checklist.length ? 'Task milestone progress' : 'Task status'}
                      </Text>
                      <Text style={styles.collabProgressEta}>{person.progress}%</Text>
                    </View>
                    <View style={styles.progressTrack}>
                      <View
                        style={[
                          styles.progressFill,
                          { width: `${person.progress}%` },
                        ]}
                      />
                    </View>

                    {person.details.map((detail, detailIndex) => (
                      <View key={`${person.id}-${detailIndex}`} style={styles.detailRow}>
                        <View
                          style={[
                            styles.detailDot,
                            detail.done
                              ? styles.detailDotDone
                              : styles.detailDotActive,
                          ]}
                        >
                          {detail.done ? (
                            <CheckGlyph color={colors.tertiary} size={10} />
                          ) : null}
                        </View>
                        <View style={styles.detailBody}>
                          <Text
                            style={[
                              styles.detailLabel,
                              detail.done && styles.detailLabelDone,
                            ]}
                            numberOfLines={1}
                          >
                            {detail.label}
                          </Text>
                          <Text
                            style={[
                              styles.detailState,
                              !detail.done && styles.detailStateActive,
                            ]}
                          >
                            {detail.status}
                          </Text>
                        </View>
                      </View>
                    ))}
                  </View>
                ) : null}
              </View>
            );
            })
          )}
        </View>

        {/* Workspace roster */}
        {membersState.members.length > 0 ? (
          <View style={styles.panel}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Workspace roster</Text>
              <View style={[styles.activeNowPill, styles.rosterCountPill]}>
                <Text style={styles.activeNowText}>{membersLabel}</Text>
              </View>
            </View>

            <View style={styles.rosterList}>
              {membersState.members.map((member, index) => {
                const isOwner = task.assigneeId === member.id;

                return (
                  <Pressable
                    key={member.id}
                    accessibilityRole="button"
                    accessibilityLabel={
                      isOwner
                        ? `${displayName(member)} owns this task`
                        : `Assign this task to ${displayName(member)}`
                    }
                    onPress={() => assignTask(isOwner ? null : member.id)}
                    style={({ pressed }) => [
                      styles.rosterRow,
                      pressed && styles.pressed,
                    ]}
                  >
                    <View
                      style={[
                        styles.collabAvatar,
                        {
                          backgroundColor:
                            MEMBER_TINTS[index % MEMBER_TINTS.length],
                        },
                      ]}
                    >
                      <Text style={styles.collabInitials}>
                        {initialsFor(member.name)}
                      </Text>
                    </View>
                    <View style={styles.collabBody}>
                      <Text style={styles.collabName} numberOfLines={1}>
                        {displayName(member)}
                      </Text>
                      <Text style={styles.collabRole} numberOfLines={1}>
                        {roleLabel(member)}
                        {isSelf(member) ? ' · you' : ''}
                      </Text>
                    </View>
                    <Text
                      style={[
                        styles.rosterTag,
                        isOwner && styles.rosterTagOwner,
                      ]}
                    >
                      {isOwner ? 'Owner' : 'Assign'}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}

        {/* Focus timer */}
        <View style={styles.timerCard}>
          <View style={styles.timerTopRow}>
            <Text style={styles.timerKicker}>FOCUS TIMER</Text>

            <View style={[styles.restPill, isBreak && styles.restPillActive]}>
              <View style={styles.restDot} />
              <Text style={styles.restText}>
                {isBreak ? `Break • ${session.breakMinutes}m` : `Rest ${session.breakMinutes}m next`}
              </Text>
            </View>
          </View>

          <View style={styles.presetRow}>
            {CADENCE_PRESETS.map((minutes) => {
              const active = session.focusMinutes === minutes;
              return (
                <Pressable
                  key={minutes}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  onPress={() => setFocusCadence(minutes)}
                  style={({ pressed }) => [
                    styles.presetPill,
                    active && { backgroundColor: accent.soft },
                    pressed && styles.pressed,
                  ]}
                >
                  <Text
                    style={[
                      styles.presetText,
                      active && styles.presetTextActive,
                      active && { color: accent.deep },
                    ]}
                  >
                    {minutes}m
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.ringWrap}>
            <Svg width={RING_SIZE} height={RING_SIZE} style={styles.ringSvg}>
              <Circle
                cx={RING_SIZE / 2}
                cy={RING_SIZE / 2}
                r={RING_RADIUS}
                stroke={colors.surfaceContainer}
                strokeWidth={RING_STROKE}
                fill="none"
              />
              <Circle
                cx={RING_SIZE / 2}
                cy={RING_SIZE / 2}
                r={RING_RADIUS}
                stroke={ringColor}
                strokeWidth={RING_STROKE}
                strokeLinecap="round"
                strokeDasharray={`${RING_CIRCUMFERENCE} ${RING_CIRCUMFERENCE}`}
                strokeDashoffset={ringOffset}
                rotation="-90"
                origin={`${RING_SIZE / 2}, ${RING_SIZE / 2}`}
                fill="none"
              />
            </Svg>
            <View style={styles.ringCenter}>
              <Text style={styles.timerText}>{clock}</Text>
              <Text style={styles.intervalText}>
                {isBreak ? 'Rest Break' : `Interval ${intervalIndex + 1} of ${INTERVAL_DOTS.length}`}
              </Text>
            </View>
          </View>

          <View style={styles.dotTrail}>
            {INTERVAL_DOTS.map((dot) => (
              <View
                key={dot}
                style={[
                  styles.trailDot,
                  dot <= intervalIndex && {
                    backgroundColor: isBreak
                      ? colors.tertiary
                      : accent.container,
                  },
                ]}
              />
            ))}
          </View>

          <View style={styles.controls}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Add five minutes to this focus block"
              onPress={() => addFocusMinutes(5)}
              style={({ pressed }) => [
                styles.controlBtn,
                { backgroundColor: accent.soft },
                pressed && styles.pressed,
              ]}
            >
              <Ionicons name="timer-outline" size={17} color={accent.deep} />
              <Text style={[styles.controlText, { color: accent.deep }]}>
                +5 Min
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={primaryLabel}
              onPress={handleToggleSession}
              style={({ pressed }) => [
                styles.controlBtn,
                styles.controlPrimary,
                { backgroundColor: accent.container },
                pressed && styles.pressed,
              ]}
            >
              <Ionicons
                name={running ? 'pause' : 'play'}
                size={18}
                color={accent.on}
              />
              <Text style={[styles.controlPrimaryText, { color: accent.on }]}>
                {primaryLabel}
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Skip to the next focus interval"
              onPress={skipInterval}
              style={({ pressed }) => [
                styles.controlBtn,
                pressed && styles.pressed,
              ]}
            >
              <Ionicons
                name="play-skip-forward"
                size={16}
                color={colors.onSurface}
              />
              <Text style={styles.controlText}>Skip</Text>
            </Pressable>
          </View>
        </View>

        {/* Team comments */}
        <View style={styles.panel}>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionTitleRow}>
              <Text style={styles.sectionTitle}>Team Comments</Text>
              <Text style={styles.sectionCount}>({comments.length})</Text>
            </View>
          </View>

          {taskId ? (
            <>
              {comments.length === 0 ? (
                <Text style={styles.commentEmpty}>
                  No comments yet. Ask the team anything about this task.
                </Text>
              ) : (
                comments.map((comment) => {
                  const author = membersById.get(comment.user_id);

                  return (
                    <View key={comment.id} style={styles.commentRow}>
                      <View style={styles.commentAvatar}>
                        <Text style={styles.commentInitial}>
                          {initialsFor(author?.name)}
                        </Text>
                      </View>
                      <View style={styles.commentBody}>
                        <Text style={styles.commentAuthor} numberOfLines={1}>
                          {displayName(author) || 'Teammate'}
                          {isSelf(author) ? ' · you' : ''}
                        </Text>
                        <Text style={styles.commentText}>{comment.content}</Text>
                      </View>
                    </View>
                  );
                })
              )}

              <View style={styles.commentComposer}>
                <TextInput
                  accessibilityLabel="Write a comment"
                  value={commentDraft}
                  onChangeText={setCommentDraft}
                  placeholder="Write a comment…"
                  placeholderTextColor={colors.secondary}
                  multiline
                  style={styles.commentInput}
                />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Post comment"
                  disabled={commentBusy || !commentDraft.trim()}
                  onPress={postComment}
                  style={({ pressed }) => [
                    styles.commentSend,
                    (commentBusy || !commentDraft.trim()) &&
                      styles.commentSendDisabled,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={styles.commentSendText}>
                    {commentBusy ? 'Sending…' : 'Post'}
                  </Text>
                </Pressable>
              </View>

              {commentError ? (
                <Text style={styles.commentError}>{commentError}</Text>
              ) : null}
            </>
          ) : (
            <Text style={styles.commentEmpty}>
              Comments appear on tasks saved to a workspace.
            </Text>
          )}
        </View>

        {/* Task context: real facts from the task itself. */}
        <View style={styles.energyCard}>
          <View style={styles.energyIcon}>
            <Text style={styles.energyGlyph}>◎</Text>
          </View>
          <View style={styles.energyBody}>
            <Text style={styles.energyLabel}>TASK CONTEXT</Text>
            <Text style={styles.energyValue}>
              {task.workspace || workspace.name} •{' '}
              {formatDeepMinutes(task.deepMinutes || 0)} •{' '}
              {PRIORITY_LABEL[task.priority] || 'P2 Normal'}
            </Text>
          </View>
        </View>
      </ScrollView>

      <View
        style={[
          styles.dockWrap,
          { paddingBottom: Math.max(insets.bottom, 12) },
        ]}
        pointerEvents="box-none"
      >
        <View style={styles.dock}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Reset timer"
            onPress={resetFocus}
            style={({ pressed }) => [
              styles.dockCircle,
              { backgroundColor: accent.soft },
              pressed && styles.pressed,
            ]}
          >
            <Text style={[styles.dockCircleGlyph, { color: accent.deep }]}>
              ↺
            </Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={handleToggleSession}
            style={({ pressed }) => [
              styles.dockPrimary,
              { backgroundColor: accent.container },
              pressed && styles.pressed,
            ]}
          >
            <Text style={[styles.dockPrimaryGlyph, { color: accent.on }]}>
              {running ? '❚❚' : '▶'}
            </Text>
            <Text style={[styles.dockPrimaryText, { color: accent.on }]}>
              {dockLabel}
            </Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.sm,
  },
  collabEmpty: {
    ...type.bodySm,
    fontSize: 11,
    color: colors.secondary,
    paddingVertical: spacing.sm,
  },
  collabEmptyWrap: {
    paddingVertical: spacing.sm,
    gap: spacing.sm,
  },
  assignButton: {
    alignSelf: 'flex-start',
    minHeight: 38,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    borderRadius: radii.pill,
    backgroundColor: colors.primaryContainer,
  },
  assignButtonText: {
    ...type.labelMd,
    color: colors.onPrimaryFixed,
  },
  milestoneEmpty: {
    ...type.bodySm,
    color: colors.secondary,
    paddingVertical: spacing.sm,
  },
  subtaskComposer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  subtaskInput: {
    flex: 1,
    minHeight: 40,
    paddingHorizontal: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
    ...type.bodyMd,
    color: colors.onSurface,
  },
  subtaskAdd: {
    minHeight: 40,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.pill,
    backgroundColor: colors.primaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subtaskAddText: {
    ...type.labelMd,
    fontSize: 10.5,
    color: colors.onPrimaryFixed,
  },
  commentEmpty: {
    ...type.bodySm,
    fontSize: 11,
    color: colors.secondary,
    paddingVertical: spacing.sm,
  },
  commentRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
  },
  commentAvatar: {
    width: 28,
    height: 28,
    borderRadius: radii.pill,
    backgroundColor: colors.amberSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  commentInitial: {
    ...type.labelSm,
    fontSize: 9.5,
    color: colors.primary,
  },
  commentBody: {
    flex: 1,
  },
  commentAuthor: {
    ...type.labelLg,
    fontSize: 11,
  },
  commentText: {
    ...type.bodySm,
    fontSize: 11.5,
    lineHeight: 16,
    color: colors.onSurface,
    marginTop: 1,
  },
  commentComposer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  commentInput: {
    flex: 1,
    minHeight: 40,
    maxHeight: 96,
    paddingHorizontal: spacing.md,
    paddingVertical: 9,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
    ...type.bodyMd,
    color: colors.onSurface,
  },
  commentSend: {
    minHeight: 40,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.pill,
    backgroundColor: colors.primaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  commentSendDisabled: {
    opacity: 0.5,
  },
  commentSendText: {
    ...type.labelMd,
    fontSize: 10.5,
    color: colors.onPrimaryFixed,
  },
  commentError: {
    ...type.bodySm,
    fontSize: 10,
    color: '#ba1a1a',
    marginTop: 4,
  },
  emptyTitle: {
    ...type.headlineSm,
    color: colors.onSurface,
    textAlign: 'center',
  },
  emptySub: {
    ...type.bodyMd,
    color: colors.secondary,
    textAlign: 'center',
  },
  emptyAction: {
    marginTop: spacing.md,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: radii.pill,
    backgroundColor: colors.primaryContainer,
  },
  emptyActionText: {
    ...type.labelLg,
    color: colors.onPrimaryContainer,
  },
  root: {
    flex: 1,
    backgroundColor: colors.surface,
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
    marginBottom: spacing.md,
  },
  headerCircle: {
    width: 38,
    height: 38,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceContainerLow,
  },
  closeGlyph: {
    fontSize: 15,
    color: colors.onSurface,
    fontFamily: 'PlusJakartaSans_700Bold',
  },
  moreGlyph: {
    fontSize: 18,
    color: colors.onSurface,
    fontFamily: 'PlusJakartaSans_800ExtraBold',
  },
  editGlyph: {
    ...type.labelSm,
    fontSize: 10,
    color: colors.onSurface,
  },
  headerTitle: {
    ...type.headlineSm,
    fontSize: 18,
  },
  pressed: {
    opacity: 0.75,
  },

  /* Hero */
  hero: {
    backgroundColor: '#fff3d6',
    borderRadius: radii.xl,
    padding: spacing.xl,
    marginBottom: spacing.lg,
    overflow: 'hidden',
    ...shadows.card,
  },
  heroOrb: {
    position: 'absolute',
    width: 170,
    height: 170,
    borderRadius: 85,
    right: -46,
    top: -54,
    backgroundColor: 'rgba(245,158,11,0.20)',
  },
  heroTags: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: spacing.md,
  },
  heroTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255,255,255,0.72)',
  },
  heroTagGlyph: {
    fontSize: 11,
    color: colors.primary,
    fontFamily: 'PlusJakartaSans_800ExtraBold',
  },
  urgentGlyph: {
    color: '#ba1a1a',
  },
  heroTagText: {
    ...type.labelSm,
    fontSize: 9,
    color: colors.onSurface,
    textTransform: 'uppercase',
  },
  heroWorkspaceTag: {
    backgroundColor: '#faecd0',
  },
  heroWorkspaceText: {
    ...type.labelSm,
    fontSize: 9,
    color: '#7c4300',
    textTransform: 'uppercase',
  },
  heroTitle: {
    ...type.headlineMobile,
    fontSize: 25,
    lineHeight: 32,
    color: '#2b1700',
  },
  heroSub: {
    ...type.bodySm,
    marginTop: 6,
    color: '#786145',
  },
  heroFooter: {
    flexDirection: 'row',
    alignItems: 'stretch',
    flexWrap: 'wrap',
    marginTop: spacing.lg,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: 'rgba(240,222,190,0.7)',
    gap: spacing.sm,
  },
  planMeta: {
    minWidth: '30%',
    flexGrow: 1,
    gap: 3,
    paddingVertical: 4,
  },
  planMetaLabel: {
    ...type.labelSm,
    fontSize: 8,
    letterSpacing: 0.6,
    color: '#786145',
  },
  planMetaValue: {
    ...type.labelMd,
    fontSize: 10,
    color: '#2b1700',
  },
  avatarRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 30,
    height: 30,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.white,
  },
  avatarOverlap: {
    marginLeft: -9,
  },
  avatarText: {
    fontSize: 10,
    fontFamily: 'PlusJakartaSans_800ExtraBold',
    color: 'rgba(26,27,34,0.75)',
  },
  avatarExtra: {
    backgroundColor: colors.inverseSurface,
  },
  avatarExtraText: {
    fontSize: 9,
    fontFamily: 'PlusJakartaSans_800ExtraBold',
    color: colors.inverseOnSurface,
  },
  contributorPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  contributorGlyph: {
    fontSize: 11,
    color: '#786145',
  },
  contributorText: {
    ...type.labelMd,
    fontSize: 10,
    color: '#786145',
  },

  /* Timer */
  timerCard: {
    backgroundColor: colors.surfaceContainerLowest,
    borderRadius: radii.xl,
    padding: spacing.xl,
    marginBottom: spacing.lg,
    alignItems: 'center',
    ...shadows.card,
  },
  timerTopRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  timerKicker: {
    ...type.labelSm,
    fontSize: 9,
    letterSpacing: 0.6,
    color: colors.secondary,
  },
  restPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(48,200,143,0.22)',
  },
  restDot: {
    width: 6,
    height: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.tertiary,
  },
  restText: {
    ...type.labelSm,
    fontSize: 8.5,
    color: colors.tertiary,
    textTransform: 'uppercase',
  },
  restPillActive: {
    backgroundColor: 'rgba(48,200,143,0.34)',
  },
  presetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: spacing.xs,
  },
  presetPill: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainer,
  },
  presetPillActive: {
    backgroundColor: colors.primaryFixed,
  },
  presetText: {
    ...type.labelSm,
    fontSize: 11,
    color: colors.secondary,
  },
  presetTextActive: {
    color: colors.onPrimaryFixed,
    fontFamily: 'PlusJakartaSans_700Bold',
  },
  ringWrap: {
    width: RING_SIZE,
    height: RING_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: spacing.md,
  },
  ringSvg: {
    position: 'absolute',
  },
  trailDotBreak: {
    backgroundColor: colors.tertiary,
  },
  ringTrack: {
    position: 'absolute',
    width: 176,
    height: 176,
    borderRadius: 88,
    borderWidth: 11,
    borderColor: colors.surfaceContainer,
  },
  ringProgress: {
    position: 'absolute',
    width: 176,
    height: 176,
    borderRadius: 88,
    borderWidth: 11,
    borderColor: 'transparent',
  },
  ringProgressRunning: {
    borderTopColor: colors.primaryContainer,
    borderRightColor: colors.primaryContainer,
    transform: [{ rotate: '-45deg' }],
  },
  ringProgressPaused: {
    borderTopColor: colors.outlineVariant,
    borderRightColor: colors.outlineVariant,
    transform: [{ rotate: '-45deg' }],
  },
  ringCenter: {
    alignItems: 'center',
  },
  timerText: {
    ...type.display,
    fontSize: 42,
    lineHeight: 48,
    letterSpacing: -1.5,
  },
  intervalText: {
    ...type.labelSm,
    fontSize: 9,
    marginTop: 2,
    textTransform: 'uppercase',
    color: colors.secondary,
  },
  dotTrail: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginBottom: spacing.lg,
  },
  trailDot: {
    width: 26,
    height: 7,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainer,
  },
  trailDotActive: {
    backgroundColor: colors.primaryContainer,
  },
  controls: {
    width: '100%',
    flexDirection: 'row',
    gap: spacing.sm,
  },
  controlBtn: {
    flex: 1,
    height: 50,
    paddingHorizontal: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainer,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 6,
  },
  controlPrimary: {
    height: 50,
    backgroundColor: colors.inverseSurface,
  },
  controlGlyph: {
    fontSize: 12,
    color: colors.onSurface,
    fontFamily: 'PlusJakartaSans_800ExtraBold',
  },
  controlText: {
    ...type.labelMd,
    fontSize: 10.5,
    color: colors.onSurface,
  },
  controlPrimaryGlyph: {
    fontSize: 14,
    color: colors.primaryContainer,
    fontFamily: 'PlusJakartaSans_800ExtraBold',
  },
  controlPrimaryText: {
    ...type.labelMd,
    fontSize: 11.5,
    color: colors.white,
  },

  /* Sections */
  section: {
    marginBottom: spacing.lg,
  },
  panel: {
    backgroundColor: colors.surfaceContainerLowest,
    borderRadius: radii.xl,
    padding: spacing.lg,
    marginBottom: spacing.lg,
    ...shadows.card,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
    flexShrink: 1,
    flexWrap: 'wrap',
  },
  sectionTitle: {
    ...type.headlineSm,
    fontSize: 17,
  },
  sectionCount: {
    ...type.labelMd,
    fontSize: 10.5,
    color: colors.secondary,
  },
  addCircle: {
    width: 30,
    height: 30,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addGlyph: {
    fontSize: 14,
    color: colors.onSurface,
    fontFamily: 'PlusJakartaSans_700Bold',
  },

  /* Subtasks */
  subtaskStack: {
    gap: 8,
  },
  subtask: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceContainerLowest,
    overflow: 'hidden',
    ...shadows.chip,
  },
  subtaskActive: {
    ...shadows.card,
  },
  activeRail: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 4,
    backgroundColor: colors.primaryContainer,
  },
  subtaskCheck: {
    width: 24,
    height: 24,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainer,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  subtaskCheckDone: {
    backgroundColor: 'rgba(48,200,143,0.22)',
  },
  subtaskCheckActive: {
    backgroundColor: colors.primaryFixed,
  },
  subtaskDot: {
    width: 7,
    height: 7,
    borderRadius: radii.pill,
    backgroundColor: colors.outlineVariant,
  },
  subtaskDotActive: {
    width: 9,
    height: 9,
    backgroundColor: colors.primaryContainer,
  },
  subtaskBody: {
    flex: 1,
    minWidth: 0,
  },
  subtaskLabel: {
    ...type.bodyMd,
    color: colors.secondary,
  },
  subtaskLabelDone: {
    textDecorationLine: 'line-through',
    color: colors.secondary,
  },
  subtaskLabelActive: {
    ...type.bodyMd,
    color: colors.onSurface,
    fontFamily: 'PlusJakartaSans_600SemiBold',
  },
  subtaskMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 5,
    flexWrap: 'wrap',
  },
  currentFocusPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: radii.pill,
    backgroundColor: colors.primaryFixed,
  },
  currentFocusText: {
    ...type.labelSm,
    fontSize: 8.5,
    color: '#653e00',
  },
  subtaskNote: {
    ...type.labelSm,
    fontSize: 8.5,
    marginTop: 4,
    color: colors.outline,
  },
  subtaskMain: {
    flex: 1,
    minWidth: 0,
    gap: 6,
  },
  subtaskRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  subtaskToggle: {
    paddingTop: 1,
  },
  milestoneAssign: {
    minHeight: 28,
    maxWidth: 74,
    paddingHorizontal: 9,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  milestoneAssignSet: {
    backgroundColor: colors.primaryFixed,
  },
  milestoneAssignText: {
    ...type.labelSm,
    fontSize: 8,
    color: colors.secondary,
  },
  milestoneAssignTextSet: {
    color: colors.primary,
  },
  milestonePicker: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  milestonePickerChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainer,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
  },
  milestonePickerChipActive: {
    backgroundColor: colors.primaryContainer,
    borderColor: colors.primaryContainer,
  },
  milestonePickerText: {
    ...type.labelSm,
    fontSize: 8.5,
    color: colors.onSurface,
  },
  milestonePickerTextActive: {
    color: colors.onPrimaryFixed,
  },
  memberPicker: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: spacing.sm,
    marginBottom: spacing.xs,
  },
  memberPickerChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainer,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
  },
  memberPickerChipActive: {
    backgroundColor: colors.primaryContainer,
    borderColor: colors.primaryContainer,
  },
  memberPickerText: {
    ...type.labelMd,
    fontSize: 10,
    color: colors.onSurface,
  },
  memberPickerTextActive: {
    color: colors.onPrimaryFixed,
  },

  /* Collaborators */
  activeNowPill: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(48,200,143,0.22)',
  },
  activeNowText: {
    ...type.labelSm,
    fontSize: 8,
    color: colors.tertiary,
    textTransform: 'uppercase',
  },
  unassignedPill: {
    backgroundColor: colors.surfaceContainer,
  },
  unassignedPillText: {
    color: colors.secondary,
  },
  progressTrack: {
    height: 7,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainer,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: radii.pill,
    backgroundColor: colors.primaryContainer,
  },
  collabCard: {
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
    overflow: 'hidden',
    marginBottom: spacing.sm,
  },
  collabRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.sm,
  },
  collabAvatar: {
    width: 34,
    height: 34,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  collabInitials: {
    fontSize: 10,
    fontFamily: 'PlusJakartaSans_800ExtraBold',
    color: 'rgba(26,27,34,0.75)',
  },
  collabBody: {
    flex: 1,
    minWidth: 0,
  },
  collabName: {
    ...type.labelMd,
    fontSize: 11,
    color: colors.onSurface,
  },
  collabRole: {
    ...type.labelSm,
    fontSize: 8.5,
    marginTop: 1,
    color: colors.secondary,
  },
  rosterCountPill: {
    backgroundColor: colors.surfaceContainer,
  },
  rosterList: {
    gap: spacing.xxs,
  },
  rosterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
  },
  rosterTag: {
    ...type.labelSm,
    fontSize: 9,
    color: colors.secondary,
    textTransform: 'uppercase',
  },
  rosterTagOwner: {
    color: colors.tertiary,
  },
  collabBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radii.pill,
    backgroundColor: colors.primaryFixed,
  },
  collabBadgeEmerald: {
    backgroundColor: 'rgba(48,200,143,0.22)',
  },
  collabBadgeNeutral: {
    backgroundColor: colors.surfaceContainer,
  },
  collabBadgeText: {
    ...type.labelSm,
    fontSize: 8,
    color: colors.onPrimaryFixed,
  },
  collabBadgeTextEmerald: {
    color: colors.tertiary,
  },
  collabBadgeTextNeutral: {
    color: colors.secondary,
  },
  chevronOpen: {
    transform: [{ rotate: '180deg' }],
  },
  collabDetails: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
    gap: spacing.sm,
  },
  collabProgressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  collabProgressLabel: {
    ...type.labelSm,
    fontSize: 9,
    color: colors.secondary,
    textTransform: 'uppercase',
  },
  collabProgressEta: {
    ...type.labelSm,
    fontSize: 8,
    color: colors.secondary,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: 5,
  },
  detailDot: {
    width: 19,
    height: 19,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailDotDone: {
    backgroundColor: 'rgba(48,200,143,0.22)',
  },
  detailDotActive: {
    backgroundColor: colors.primaryFixed,
    borderWidth: 2,
    borderColor: colors.primaryContainer,
  },
  detailBody: {
    flex: 1,
    minWidth: 0,
  },
  detailLabel: {
    ...type.bodySm,
    fontSize: 11,
    color: colors.onSurface,
  },
  detailLabelDone: {
    textDecorationLine: 'line-through',
    color: colors.secondary,
  },
  detailState: {
    ...type.labelSm,
    fontSize: 8,
    marginTop: 1,
    color: colors.tertiary,
  },
  detailStateActive: {
    color: colors.primary,
  },

  /* Energy + resources */
  energyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceContainerLowest,
    marginBottom: spacing.lg,
    ...shadows.chip,
  },
  energyIcon: {
    width: 38,
    height: 38,
    borderRadius: radii.pill,
    backgroundColor: colors.primaryFixed,
    alignItems: 'center',
    justifyContent: 'center',
  },
  energyGlyph: {
    fontSize: 16,
    color: colors.primaryContainer,
    fontFamily: 'PlusJakartaSans_800ExtraBold',
  },
  energyBody: {
    flex: 1,
  },
  energyLabel: {
    ...type.labelSm,
    fontSize: 8.5,
    color: colors.secondary,
    textTransform: 'uppercase',
  },
  energyValue: {
    ...type.labelMd,
    fontSize: 11,
    marginTop: 2,
    color: colors.onSurface,
  },
  infoGlyph: {
    fontSize: 11,
    color: colors.secondary,
    fontFamily: 'PlusJakartaSans_700Bold',
    borderWidth: 1,
    borderColor: colors.secondary,
    borderRadius: radii.pill,
    width: 17,
    height: 17,
    textAlign: 'center',
    lineHeight: 15,
  },
  resources: {
    gap: spacing.sm,
  },
  resourcesLabel: {
    ...type.labelSm,
    fontSize: 8.5,
    color: colors.secondary,
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  resourceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceContainerLowest,
    ...shadows.chip,
  },
  resourceIcon: {
    width: 36,
    height: 36,
    borderRadius: radii.sm,
    backgroundColor: colors.surfaceContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resourceIconAmber: {
    backgroundColor: '#faecd0',
  },
  resourceGlyph: {
    fontSize: 15,
    color: colors.onSurface,
  },
  resourceGlyphAmber: {
    fontSize: 15,
    color: '#7c4300',
  },
  resourceBody: {
    flex: 1,
    minWidth: 0,
  },
  resourceName: {
    ...type.labelMd,
    fontSize: 11.5,
    color: colors.onSurface,
  },
  resourceMeta: {
    ...type.labelSm,
    fontSize: 8.5,
    marginTop: 2,
    color: colors.secondary,
  },
  resourceAction: {
    fontSize: 14,
    color: colors.secondary,
  },

  /* Dock */
  dockWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.sm,
  },
  dock: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.xs,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255,255,255,0.94)',
    ...shadows.floating,
  },
  dockCircle: {
    width: 44,
    height: 44,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainerHigh,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dockCircleGlyph: {
    fontSize: 17,
    color: colors.onSurface,
  },
  dockPrimary: {
    flex: 1,
    height: 52,
    borderRadius: radii.pill,
    backgroundColor: colors.primaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  dockPrimaryGlyph: {
    fontSize: 15,
    color: colors.onPrimaryFixed,
  },
  dockPrimaryText: {
    ...type.labelLg,
    fontSize: 13,
    color: colors.onPrimaryFixed,
  },
});
