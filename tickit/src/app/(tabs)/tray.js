import { usePathname, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { decideApproval, fetchApprovals } from '../../api/client';
import { navigateTab } from '../../navigation/tabs';
import {
  ArrowRightGlyph,
  CheckGlyph,
  ScreenFade,
  SyncPill,
  WarmBottomBar,
  WarmHeader,
} from '../../components/warm';
import { isDoneStatus, TODAY_ORDINAL } from '../../data/tasks';
import { approveTask, retrySync, updateTask, useTasks } from '../../store/tasks';
import { useWorkspace } from '../../store/workspace';
import { colors, radii, shadows, spacing, type } from '../../theme/tokens';

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'urgent', label: 'Urgent' },
  { key: 'approval', label: 'Needs Approval' },
];

/** The two demo items the tray is seeded with. */
const TRAY_IDS = ['recipe-trigger', 'client-signoff'];

const SENDERS = {
  'recipe-trigger': {
    name: 'Marcus Chen',
    handle: '@mchen',
    role: 'Ops B • Core Sync Logic',
    tone: '#f9c98a',
  },
  'client-signoff': {
    name: 'Elena Vance',
    handle: '@elena',
    role: 'Client Brand Alignment',
    tone: '#a7e8cc',
  },
};

const isApprovalTask = (task) =>
  task.kind === 'recipe' || task.kind === 'signoff' || task._approvalId;

export default function TrayScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const pathname = usePathname();

  const { tasks, syncState } = useTasks();
  const { id: workspaceId, name: workspaceName } = useWorkspace();
  const [filter, setFilter] = useState('all');
  const [published, setPublished] = useState({});
  const [remoteApprovals, setRemoteApprovals] = useState([]);

  useEffect(() => {
    let active = true;
    if (!workspaceId) return undefined;

    fetchApprovals(workspaceId, 'pending')
      .then((data) => {
        if (!active) return;
        const mapped = (data?.approvals || []).map((item) => ({
          id: `approval-${item.id}`,
          _approvalId: item.id,
          _targetType: item.target_type,
          _targetId: item.target_id,
          kind: 'signoff',
          priority: 'urgent',
          status: item.status === 'approved' ? 'approved' : 'scheduled',
          title:
            item.target_type === 'note'
              ? 'Note approval requested'
              : 'Task approval requested',
          description: item.note || 'Waiting for workspace sign-off.',
          deepMinutes: 15,
        }));
        setRemoteApprovals(mapped);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [workspaceId]);

  const workspaceTrayTasks = tasks.filter(
    (task) =>
      TRAY_IDS.includes(task.id) ||
      task.status === 'draft' ||
      (task.priority === 'urgent' && !isDoneStatus(task.status)),
  );
  const items = [...remoteApprovals, ...workspaceTrayTasks];

  const counts = {
    all: items.length,
    urgent: items.filter((task) => task.priority === 'urgent').length,
    approval: items.filter(isApprovalTask).length,
  };

  const visible = items.filter((task) => {
    if (filter === 'urgent') return task.priority === 'urgent';
    if (filter === 'approval') return isApprovalTask(task);
    return true;
  });

  const accept = (task) => {
    approveTask(task.id);
    navigateTab(router, pathname, '/today');
  };

  const editItem = (task) => {
    router.push({
      pathname: '/task-edit',
      params: { id: task.id },
    });
  };

  // Tasks without a date get the first free work block over the next two weeks.
  const scheduleItem = (task) => {
    const duration = Math.max(15, task.deepMinutes || 30);
    const startDay = TODAY_ORDINAL + 1;
    let slot = null;

    for (let offset = 0; offset < 14 && !slot; offset += 1) {
      const ordinal = startDay + offset;
      const dayTasks = tasks
        .filter((item) => item.id !== task.id && item.ordinal === ordinal && !isDoneStatus(item.status))
        .sort((left, right) => (left.start || 9 * 60) - (right.start || 9 * 60));
      let candidate = 9 * 60;

      while (candidate + duration <= 17 * 60) {
        const collision = dayTasks.find((item) => {
          const itemStart = item.start ?? 9 * 60;
          const itemEnd = itemStart + (item.deepMinutes || 30);
          return itemStart < candidate + duration && itemEnd > candidate;
        });
        if (!collision) {
          slot = { ordinal, start: candidate };
          break;
        }
        const collisionEnd = (collision.start ?? 9 * 60) + (collision.deepMinutes || 30);
        candidate = Math.ceil(collisionEnd / 15) * 15;
      }
    }

    if (slot) updateTask(task.id, slot);
  };

  const publish = async (task) => {
    if (task._approvalId && workspaceId) {
      try {
        await decideApproval(workspaceId, task._approvalId, {
          status: 'approved',
        });
      } catch {
        // Keep optimistic UI state
      }
    } else {
      approveTask(task.id);
    }
    setPublished((prev) => ({ ...prev, [task.id]: true }));
  };

  return (
    <ScreenFade style={styles.root}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: insets.top + 10,
            paddingBottom: 208 + insets.bottom,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <WarmHeader
          workspace={workspaceName}
          onSearch={() => router.push('/search')}
        />

        <View style={styles.titleRow}>
          <View style={styles.titleLeft}>
            <Text style={styles.title}>Incoming Tray</Text>
            <View style={styles.countBadge}>
              <Text style={styles.countText}>{counts.all}</Text>
            </View>
          </View>
          <SyncPill state={syncState} onRetry={retrySync} />
        </View>

        <View style={styles.filters}>
          {FILTERS.map((item) => {
            const active = item.key === filter;
            return (
              <Pressable
                key={item.key}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                onPress={() => setFilter(item.key)}
                style={({ pressed }) => [
                  styles.filterChip,
                  active && styles.filterChipActive,
                  pressed && styles.pressed,
                ]}
              >
                <Text
                  style={[
                    styles.filterText,
                    active && styles.filterTextActive,
                  ]}
                >
                  {item.label} ({counts[item.key]})
                </Text>
              </Pressable>
            );
          })}
        </View>

        {visible.length === 0 ? (
          <View style={styles.empty}>
            <View style={styles.emptyIcon}>
              <CheckGlyph size={18} color={colors.tertiary} />
            </View>
            <Text style={styles.emptyTitle}>Tray cleared</Text>
            <Text style={styles.emptySub}>
              Nothing needs a decision right now. New work will land here.
            </Text>
          </View>
        ) : (
          visible.map((task) =>
            isApprovalTask(task) ? (
              <ApprovalCard
                key={task.id}
                task={task}
                sender={SENDERS[task.id] || SENDERS['client-signoff']}
                published={Boolean(published[task.id])}
                onPublish={() => publish(task)}
                onRequestChanges={() => router.push('/note-editor')}
                onDiff={() => router.push('/rules')}
              />
            ) : (
              <UrgentCard
                key={task.id}
                task={task}
                sender={SENDERS[task.id] || SENDERS['recipe-trigger']}
                onAccept={() => accept(task)}
                onEdit={() => editItem(task)}
                onAsk={() => router.push('/channels')}
                onSchedule={
                  task.ordinal == null
                    ? () => scheduleItem(task)
                    : undefined
                }
                onOpen={() =>
                  router.push({
                    pathname: '/task-focus',
                    params: { id: task.id },
                  })
                }
              />
            ),
          )
        )}
      </ScrollView>

      <View
        style={[
          styles.bottomWrap,
          { paddingBottom: Math.max(insets.bottom, 12) },
        ]}
        pointerEvents="box-none"
      >
        <WarmBottomBar active="Tray" />
      </View>
    </ScreenFade>
  );
}

function SenderRow({ sender, meta }) {
  return (
    <View style={styles.senderRow}>
      <View style={[styles.avatar, { backgroundColor: sender.tone }]}>
        <Text style={styles.avatarText}>{sender.name.charAt(0)}</Text>
      </View>
      <View style={styles.senderCopy}>
        <Text style={styles.senderName}>
          {sender.name} <Text style={styles.senderHandle}>{sender.handle}</Text>
        </Text>
        <Text style={styles.senderRole} numberOfLines={1}>
          {meta || sender.role}
        </Text>
      </View>
    </View>
  );
}

function UrgentCard({ task, sender, onAccept, onEdit, onAsk, onOpen, onSchedule }) {
  const done = isDoneStatus(task.status);
  const unscheduled = task.ordinal == null;

  return (
    <View style={styles.card}>
      <View style={styles.cardTop}>
        <View style={styles.urgentPill}>
          <Text style={styles.urgentPillText}>
            {unscheduled
              ? 'UNSCHEDULED • PICK A DAY'
              : done
                ? 'APPROVED • MOVED TO TODAY'
                : 'URGENT • DUE TODAY'}
          </Text>
        </View>
        <Text style={styles.moreGlyph}>•••</Text>
      </View>

      <View style={styles.estimatePill}>
        <Text style={styles.estimateText}>
          ◔ {Math.max(1, Math.round((task.deepMinutes || 30) / 60))}h{' '}
          {(task.deepMinutes || 30) % 60 || ''}
          {task.deepMinutes ? 'm est' : 'est'}
        </Text>
      </View>

      <SenderRow sender={sender} meta={sender.role} />

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={task.title}
        onPress={onOpen}
      >
        <Text style={styles.cardTitle}>{task.title}</Text>
        <Text style={styles.cardBody} numberOfLines={2}>
          {task.description}
        </Text>
      </Pressable>

      <View style={styles.tagRow}>
        <View style={styles.tag}>
          <Text style={styles.tagText}>
            #{task.id.split('-').slice(-1)[0]}-engine
          </Text>
        </View>
        <Text style={styles.tagMeta}>PO Critical Blocker</Text>
      </View>

      <View style={styles.actionRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Accept ${task.title}`}
          onPress={onAccept}
          style={({ pressed }) => [
            styles.primaryBtn,
            pressed && styles.btnPressed,
          ]}
        >
          <CheckGlyph color={colors.onPrimaryFixed} size={13} />
          <Text style={styles.primaryBtnText}>
            {done ? 'Accepted' : 'Accept'}
          </Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Edit ${task.title}`}
          onPress={onEdit}
          style={({ pressed }) => [
            styles.softBtn,
            pressed && styles.btnPressed,
          ]}
        >
          <Text style={styles.softBtnText}>✎ Edit</Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Ask in channels"
          onPress={onAsk}
          style={({ pressed }) => [
            styles.commentBtn,
            pressed && styles.btnPressed,
          ]}
        >
          <Text style={styles.commentGlyph}>▢</Text>
        </Pressable>

        {onSchedule ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Auto-schedule ${task.title}`}
            onPress={onSchedule}
            style={({ pressed }) => [
              styles.softBtn,
              pressed && styles.btnPressed,
            ]}
          >
            <Text style={styles.softBtnText}>Auto-schedule</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

function ApprovalCard({
  task,
  sender,
  published,
  onPublish,
  onRequestChanges,
  onDiff,
}) {
  return (
    <View style={styles.card}>
      <View style={styles.cardTop}>
        <View style={styles.approvalPill}>
          <Text style={styles.approvalPillText}>
            ≡ RECIPE STEP • APPROVAL
          </Text>
        </View>
        <Text style={styles.moreGlyph}>•••</Text>
      </View>

      <View style={styles.routePill}>
        <Text style={styles.routeText}>Client A → Ops B</Text>
      </View>

      <SenderRow sender={sender} meta={sender.role} />

      <Text style={styles.cardTitle}>
        Approve Q4 Marketing Deliverables Note &amp; publish to Ops B
      </Text>

      <View style={styles.metaRow}>
        <Text style={styles.metaText}>
          Due today • {task.deepMinutes || 30}m est
        </Text>
        {published ? (
          <View style={styles.publishedPill}>
            <Text style={styles.publishedText}>Published</Text>
          </View>
        ) : null}
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Preview document"
        onPress={onDiff}
        style={({ pressed }) => [styles.docRow, pressed && styles.pressed]}
      >
        <View style={styles.docIcon}>
          <Text style={styles.docGlyph}>▤</Text>
        </View>
        <View style={styles.docCopy}>
          <Text style={styles.docTitle} numberOfLines={1}>
            Q4_Deliverables_Summary.md
          </Text>
          <Text style={styles.docMeta}>4.2 KB • Markdown Note</Text>
        </View>
        <Text style={styles.docEye}>◉</Text>
      </Pressable>

      <View style={styles.approvalActions}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={published ? 'Published' : 'Approve and publish'}
          disabled={published}
          onPress={onPublish}
          style={({ pressed }) => [
            styles.publishBtn,
            published && styles.publishBtnDone,
            pressed && styles.btnPressed,
          ]}
        >
          <Text style={styles.publishText}>
            {published ? 'Published' : 'Approve\n& Publish'}
          </Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Request changes"
          onPress={onRequestChanges}
          style={({ pressed }) => [
            styles.changesBtn,
            pressed && styles.btnPressed,
          ]}
        >
          <Text style={styles.changesText}>⇄{'  '}Request{'\n'}Changes</Text>
        </Pressable>
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="View detailed diff and run log"
        onPress={onDiff}
        style={({ pressed }) => [
          styles.diffLink,
          pressed && styles.pressed,
        ]}
      >
        <Text style={styles.diffText}>View Detailed Diff &amp; Run Log</Text>
        <ArrowRightGlyph color={colors.primary} size={14} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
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
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.lg,
    gap: spacing.sm,
  },
  titleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  title: {
    ...type.headlineMobile,
    fontSize: 22,
    lineHeight: 28,
  },
  countBadge: {
    width: 26,
    height: 26,
    borderRadius: radii.pill,
    backgroundColor: colors.primaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countText: {
    ...type.labelMd,
    color: colors.onPrimaryFixed,
    fontSize: 12,
  },
  filters: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  filterChip: {
    paddingHorizontal: spacing.lg,
    paddingVertical: 10,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
  },
  filterChipActive: {
    backgroundColor: colors.inverseSurface,
    borderColor: colors.inverseSurface,
  },
  filterText: {
    ...type.labelMd,
    fontSize: 11.5,
    color: colors.onSurface,
  },
  filterTextActive: {
    color: colors.white,
  },
  card: {
    backgroundColor: colors.surfaceContainerLowest,
    borderRadius: radii.xl,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
    padding: spacing.xl,
    marginBottom: spacing.lg,
    gap: spacing.md,
    ...shadows.card,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  urgentPill: {
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: '#fde3c0',
  },
  urgentPillText: {
    ...type.labelSm,
    fontSize: 10,
    letterSpacing: 0.5,
    color: '#7c4a00',
  },
  approvalPill: {
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: '#b8f5d8',
  },
  approvalPillText: {
    ...type.labelSm,
    fontSize: 10,
    letterSpacing: 0.5,
    color: '#006c49',
  },
  moreGlyph: {
    color: colors.secondary,
    fontSize: 14,
    letterSpacing: 1,
  },
  estimatePill: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainer,
  },
  estimateText: {
    ...type.labelSm,
    fontSize: 9.5,
    color: colors.onSecondaryContainer,
    letterSpacing: 0.2,
  },
  routePill: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainer,
  },
  routeText: {
    ...type.bodySm,
    fontSize: 10.5,
    color: colors.onSecondaryContainer,
  },
  senderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  avatar: {
    width: 34,
    height: 34,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    ...type.labelLg,
    fontSize: 13,
    color: 'rgba(26,27,34,0.7)',
  },
  senderCopy: {
    flex: 1,
  },
  senderName: {
    ...type.labelLg,
    fontSize: 12.5,
  },
  senderHandle: {
    ...type.bodySm,
    color: colors.secondary,
    fontWeight: '500',
  },
  senderRole: {
    ...type.bodySm,
    fontSize: 10.5,
    color: colors.secondary,
  },
  cardTitle: {
    ...type.headlineSm,
    fontSize: 16,
    lineHeight: 22,
  },
  cardBody: {
    ...type.bodySm,
    fontSize: 11.5,
    lineHeight: 16,
    marginTop: 4,
  },
  tagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  tag: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainer,
  },
  tagText: {
    ...type.bodySm,
    fontSize: 10,
    color: colors.onSecondaryContainer,
  },
  tagMeta: {
    ...type.bodySm,
    fontSize: 10,
    color: colors.secondary,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: spacing.xl,
    paddingVertical: 11,
    borderRadius: radii.pill,
    backgroundColor: colors.primaryContainer,
    ...shadows.accent,
  },
  primaryBtnText: {
    ...type.labelLg,
    fontSize: 12,
    color: colors.onPrimaryFixed,
  },
  softBtn: {
    paddingHorizontal: spacing.lg,
    paddingVertical: 11,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainer,
  },
  softBtnText: {
    ...type.labelMd,
    fontSize: 11,
    color: colors.onSurface,
  },
  commentBtn: {
    width: 38,
    height: 38,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  commentGlyph: {
    fontSize: 13,
    color: colors.onSurface,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  metaText: {
    ...type.bodySm,
    fontSize: 10.5,
    color: colors.secondary,
  },
  publishedPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radii.pill,
    backgroundColor: colors.emeraldSoft,
  },
  publishedText: {
    ...type.labelSm,
    fontSize: 9,
    color: colors.emerald,
  },
  docRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceContainerLow,
  },
  docIcon: {
    width: 30,
    height: 30,
    borderRadius: radii.sm,
    backgroundColor: '#fde3c0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  docGlyph: {
    fontSize: 14,
    color: '#7c4a00',
  },
  docCopy: {
    flex: 1,
  },
  docTitle: {
    ...type.labelMd,
    fontSize: 11,
  },
  docMeta: {
    ...type.bodySm,
    fontSize: 10,
  },
  docEye: {
    fontSize: 13,
    color: colors.secondary,
  },
  approvalActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  publishBtn: {
    width: 118,
    height: 92,
    borderRadius: 46,
    backgroundColor: '#30c88f',
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.chip,
  },
  publishBtnDone: {
    backgroundColor: colors.emerald,
  },
  publishText: {
    ...type.labelLg,
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
    color: '#00301f',
  },
  changesBtn: {
    flex: 1,
    height: 92,
    borderRadius: radii.xl,
    backgroundColor: colors.surfaceContainerLow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  changesText: {
    ...type.labelLg,
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
    color: colors.onSurface,
  },
  diffLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingTop: spacing.xs,
  },
  diffText: {
    ...type.labelMd,
    fontSize: 11.5,
    color: colors.primary,
  },
  empty: {
    alignItems: 'center',
    paddingVertical: spacing.xxl,
    paddingHorizontal: spacing.xl,
    borderRadius: radii.xl,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
    ...shadows.card,
  },
  emptyIcon: {
    width: 44,
    height: 44,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainer,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  emptyTitle: {
    ...type.labelLg,
    fontSize: 14,
  },
  emptySub: {
    ...type.bodySm,
    marginTop: 4,
    textAlign: 'center',
  },
  pressed: {
    opacity: 0.7,
  },
  btnPressed: {
    transform: [{ scale: 0.97 }],
    opacity: 0.9,
  },
  bottomWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.sm,
  },
});
