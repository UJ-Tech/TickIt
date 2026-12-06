import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  deleteRule,
  fetchRuleRuns,
  fetchRules,
  runRule,
  updateRule,
} from '../api/client';
import { ScreenFade } from '../components/warm';
import { useSession } from '../store/session';
import { useWorkspace } from '../store/workspace';
import { colors, radii, shadows, spacing, type } from '../theme/tokens';
import { uuidv4 } from '../utils/ids';

const TRIGGER_LABELS = {
  'task.completed': 'Task completed',
  'task.approved': 'Task approved',
  'note.approved': 'Note approved',
  'approval.approved': 'Approval approved',
};

const ACTION_LABELS = {
  create_task: 'Create task',
  send_notification: 'Send notification',
};

const DEMO_RULES = [
  {
    id: 'demo-rule',
    name: 'Client A approval → Ops B follow-up',
    trigger_event: 'approval.approved',
    action_type: 'create_task',
    action_config: { title: 'Ops B: publish handoff' },
    status: 'active',
    target_workspace_id: 'demo-ops-b',
  },
];

function formatWhen(value) {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleString();
}

export default function RulesScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const session = useSession();
  const workspace = useWorkspace();
  const demo = session.demo;

  const [rules, setRules] = useState(demo ? DEMO_RULES : []);
  const [loading, setLoading] = useState(!demo && Boolean(workspace.id));
  const [busyId, setBusyId] = useState(null);
  const [history, setHistory] = useState({});
  const [historyOpen, setHistoryOpen] = useState({});
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  useEffect(() => {
    let active = true;

    if (demo || !workspace.id) return undefined;

    fetchRules(workspace.id)
      .then((data) => {
        if (active) setRules(data?.rules ?? []);
      })
      .catch((err) => {
        if (active) setError(err?.message || 'Unable to load rules.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [demo, workspace.id]);

  async function toggleStatus(rule) {
    if (demo || !workspace.id || busyId) return;

    const nextStatus = rule.status === 'active' ? 'paused' : 'active';

    setBusyId(rule.id);
    setError('');
    setNotice('');

    try {
      const data = await updateRule(workspace.id, rule.id, {
        status: nextStatus,
      });
      const updated = data?.rule;

      if (updated) {
        setRules((current) =>
          current.map((item) => (item.id === rule.id ? updated : item)),
        );
      }
    } catch (err) {
      setError(err?.message || 'Unable to update the rule.');
    } finally {
      setBusyId(null);
    }
  }

  async function dryRun(rule) {
    if (demo || !workspace.id || busyId) return;

    setBusyId(rule.id);
    setError('');
    setNotice('');

    try {
      const data = await runRule(workspace.id, rule.id, {
        dry_run: true,
        idempotency_key: uuidv4(),
      });
      setNotice(
        data?.run?.summary || `Dry run finished for “${rule.name}”.`,
      );
    } catch (err) {
      setError(err?.message || 'Unable to dry-run the rule.');
    } finally {
      setBusyId(null);
    }
  }

  async function removeRule(rule) {
    if (demo || !workspace.id || busyId) return;

    if (confirmDeleteId !== rule.id) {
      setConfirmDeleteId(rule.id);
      setNotice('');
      setError('');
      return;
    }

    setBusyId(rule.id);
    setError('');
    setNotice('');

    try {
      await deleteRule(workspace.id, rule.id);
      setRules((current) => current.filter((item) => item.id !== rule.id));
      setConfirmDeleteId(null);
      setNotice(`Deleted “${rule.name}”.`);
    } catch (err) {
      setError(err?.message || 'Unable to delete the rule.');
    } finally {
      setBusyId(null);
    }
  }

  async function toggleHistory(rule) {
    if (demo || !workspace.id) return;

    if (historyOpen[rule.id]) {
      setHistoryOpen((current) => ({ ...current, [rule.id]: false }));
      return;
    }

    setHistoryOpen((current) => ({ ...current, [rule.id]: true }));

    if (history[rule.id]) return;

    setBusyId(rule.id);
    setError('');

    try {
      const data = await fetchRuleRuns(workspace.id, rule.id);
      setHistory((current) => ({
        ...current,
        [rule.id]: data?.runs ?? [],
      }));
    } catch (err) {
      setError(err?.message || 'Unable to load run history.');
      setHistoryOpen((current) => ({ ...current, [rule.id]: false }));
    } finally {
      setBusyId(null);
    }
  }

  function close() {
    if (router.canGoBack()) router.back();
    else router.replace('/tray');
  }

  return (
    <ScreenFade style={styles.root}>
      <ScrollView
        style={styles.flex}
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: insets.top + 14,
            paddingBottom: insets.bottom + spacing.xxl,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close rules"
            onPress={close}
            style={({ pressed }) => [
              styles.iconBtn,
              pressed && styles.pressed,
            ]}
          >
            <Ionicons name="arrow-back" size={18} color={colors.onSurface} />
          </Pressable>

          <View style={styles.headerCopy}>
            <Text style={styles.headerTitle}>Rules &amp; Automations</Text>
            <Text style={styles.headerSub}>
              {workspace.name || 'Quiet handoffs you can audit'}
            </Text>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Add rule"
            onPress={() => router.push('/rule-setup')}
            style={({ pressed }) => [
              styles.addBtn,
              pressed && styles.pressed,
            ]}
          >
            <Ionicons name="add" size={18} color={colors.onPrimaryContainer} />
          </Pressable>
        </View>

        <View style={styles.banner}>
          <Ionicons name="flash-outline" size={14} color={colors.primary} />
          <Text style={styles.bannerText}>
            Automations only create a follow-up task or send a notification.
            Every run is recorded.
          </Text>
        </View>

        {demo ? (
          <Text style={styles.demoNote}>
            Demo rules are read-only. Sign in to pause, run or add rules.
          </Text>
        ) : null}

        {notice ? <Text style={styles.notice}>{notice}</Text> : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}

        {!demo && !workspace.id ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>Rules need a workspace</Text>
            <Text style={styles.emptyText}>
              Sign in to see the automations for your workspace.
            </Text>
          </View>
        ) : loading ? (
          <View style={styles.loading}>
            <ActivityIndicator size="small" color={colors.primary} />
            <Text style={styles.loadingText}>Loading rules…</Text>
          </View>
        ) : rules.length === 0 ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIcon}>
              <Ionicons
                name="flash-outline"
                size={22}
                color={colors.secondary}
              />
            </View>
            <Text style={styles.emptyTitle}>No rules yet</Text>
            <Text style={styles.emptyText}>
              Create a safe handoff between workspaces, then run it once to see
              exactly what would happen.
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Create the first rule"
              onPress={() => router.push('/rule-setup')}
              style={({ pressed }) => [
                styles.primaryBtn,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.primaryBtnText}>Add a rule</Text>
            </Pressable>
          </View>
        ) : (
          rules.map((rule) => {
            const busy = busyId === rule.id;
            const active = rule.status === 'active';
            const runs = history[rule.id];

            return (
              <View key={rule.id} style={styles.card}>
                <View style={styles.cardTop}>
                  <View style={styles.badgeRow}>
                    <View style={styles.badge}>
                      <Text style={styles.badgeText}>
                        {TRIGGER_LABELS[rule.trigger_event] ||
                          rule.trigger_event}
                      </Text>
                    </View>
                    <Ionicons
                      name="arrow-forward"
                      size={11}
                      color={colors.secondary}
                    />
                    <View style={styles.badgeAction}>
                      <Text style={styles.badgeActionText}>
                        {ACTION_LABELS[rule.action_type] || rule.action_type}
                      </Text>
                    </View>
                  </View>

                  <View
                    style={[
                      styles.statusPill,
                      active ? styles.statusActive : styles.statusPaused,
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusText,
                        active ? styles.statusTextActive : styles.statusTextPaused,
                      ]}
                    >
                      {active ? 'ACTIVE' : 'PAUSED'}
                    </Text>
                  </View>
                </View>

                <Text style={styles.cardTitle}>{rule.name}</Text>

                {rule.action_config?.title ? (
                  <Text style={styles.cardBody} numberOfLines={2}>
                    Creates “{rule.action_config.title}” in the target workspace.
                  </Text>
                ) : null}

                <View style={styles.actions}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={
                      active ? `Pause ${rule.name}` : `Resume ${rule.name}`
                    }
                    accessibilityState={{ disabled: busy || demo }}
                    disabled={busy || demo}
                    onPress={() => toggleStatus(rule)}
                    style={({ pressed }) => [
                      styles.actionBtn,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text style={styles.actionText}>
                      {active ? 'Pause' : 'Resume'}
                    </Text>
                  </Pressable>

                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Dry run ${rule.name}`}
                    accessibilityState={{ disabled: busy || demo }}
                    disabled={busy || demo}
                    onPress={() => dryRun(rule)}
                    style={({ pressed }) => [
                      styles.actionBtn,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text style={styles.actionText}>Dry run</Text>
                  </Pressable>

                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Run history for ${rule.name}`}
                    accessibilityState={{ disabled: busy || demo }}
                    disabled={busy || demo}
                    onPress={() => toggleHistory(rule)}
                    style={({ pressed }) => [
                      styles.actionBtn,
                      historyOpen[rule.id] && styles.actionBtnOpen,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text style={styles.actionText}>
                      History{historyOpen[rule.id] ? ' · hide' : ''}
                    </Text>
                  </Pressable>

                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={
                      confirmDeleteId === rule.id
                        ? `Confirm delete ${rule.name}`
                        : `Delete ${rule.name}`
                    }
                    accessibilityState={{ disabled: busy || demo }}
                    disabled={busy || demo}
                    onPress={() => removeRule(rule)}
                    style={({ pressed }) => [
                      styles.actionBtn,
                      confirmDeleteId === rule.id && styles.actionBtnDanger,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text
                      style={[
                        styles.actionText,
                        confirmDeleteId === rule.id && styles.actionTextDanger,
                      ]}
                    >
                      {confirmDeleteId === rule.id ? 'Confirm delete' : 'Delete'}
                    </Text>
                  </Pressable>
                </View>

                {busy ? (
                  <ActivityIndicator
                    size="small"
                    color={colors.primary}
                    style={styles.busy}
                  />
                ) : null}

                {historyOpen[rule.id] ? (
                  <View style={styles.history}>
                    <Text style={styles.historyLabel}>RECENT RUNS</Text>

                    {!runs ? (
                      <ActivityIndicator size="small" color={colors.primary} />
                    ) : runs.length === 0 ? (
                      <Text style={styles.historyEmpty}>
                        This rule has not run yet.
                      </Text>
                    ) : (
                      runs.map((run) => (
                        <View key={run.id} style={styles.runRow}>
                          <View style={styles.runTop}>
                            <Text style={styles.runStatus}>
                              {String(run.status || 'run').toUpperCase()}
                            </Text>
                            <Text style={styles.runWhen}>
                              {formatWhen(run.created_at)}
                            </Text>
                          </View>
                          <Text style={styles.runSummary}>
                            {run.summary || 'No summary recorded.'}
                          </Text>
                        </View>
                      ))
                    )}
                  </View>
                ) : null}
              </View>
            );
          })
        )}
      </ScrollView>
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
  content: {
    paddingHorizontal: spacing.xl,
    gap: spacing.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineFaint,
    alignItems: 'center',
    justifyContent: 'center',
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
    fontSize: 11,
    marginTop: 2,
  },
  addBtn: {
    width: 38,
    height: 38,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primaryContainer,
    ...shadows.accent,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radii.lg,
    backgroundColor: colors.amberSoft,
  },
  bannerText: {
    ...type.bodySm,
    fontSize: 10.5,
    lineHeight: 15,
    color: colors.onSurface,
    flex: 1,
  },
  demoNote: {
    ...type.bodySm,
    fontSize: 10.5,
    color: colors.secondary,
  },
  notice: {
    ...type.bodySm,
    fontSize: 10.5,
    color: colors.emerald,
  },
  error: {
    ...type.bodySm,
    fontSize: 10.5,
    color: '#ba1a1a',
  },
  card: {
    padding: spacing.lg,
    borderRadius: radii.xl,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
    ...shadows.card,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flexShrink: 1,
  },
  badge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainer,
  },
  badgeText: {
    ...type.labelSm,
    fontSize: 8.5,
    color: colors.secondary,
  },
  badgeAction: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radii.pill,
    backgroundColor: colors.amberSoft,
  },
  badgeActionText: {
    ...type.labelSm,
    fontSize: 8.5,
    color: colors.primary,
  },
  statusPill: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radii.pill,
  },
  statusActive: {
    backgroundColor: colors.emeraldSoft,
  },
  statusPaused: {
    backgroundColor: colors.surfaceContainer,
  },
  statusText: {
    ...type.labelSm,
    fontSize: 8,
  },
  statusTextActive: {
    color: colors.emerald,
  },
  statusTextPaused: {
    color: colors.secondary,
  },
  cardTitle: {
    ...type.headlineSm,
    fontSize: 15,
    marginTop: spacing.sm,
  },
  cardBody: {
    ...type.bodySm,
    fontSize: 11,
    lineHeight: 16,
    marginTop: 4,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  actionBtn: {
    flex: 1,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainer,
  },
  actionBtnOpen: {
    backgroundColor: colors.primaryFixed,
  },
  actionBtnDanger: {
    backgroundColor: '#fff1f0',
  },
  actionTextDanger: {
    color: '#ba1a1a',
  },
  actionText: {
    ...type.labelSm,
    fontSize: 9.5,
    letterSpacing: 0,
    color: colors.onSurface,
  },
  busy: {
    marginTop: spacing.md,
  },
  history: {
    marginTop: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.hairline,
    gap: spacing.sm,
  },
  historyLabel: {
    ...type.labelSm,
    fontSize: 8.5,
    color: colors.secondary,
  },
  historyEmpty: {
    ...type.bodySm,
    fontSize: 10.5,
  },
  runRow: {
    padding: spacing.sm,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceContainerLow,
  },
  runTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  runStatus: {
    ...type.labelSm,
    fontSize: 8.5,
    color: colors.primary,
  },
  runWhen: {
    ...type.bodySm,
    fontSize: 9,
  },
  runSummary: {
    ...type.bodySm,
    fontSize: 10.5,
    lineHeight: 15,
    color: colors.onSurface,
    marginTop: 3,
  },
  emptyCard: {
    alignItems: 'center',
    padding: spacing.xl,
    borderRadius: radii.xl,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
  },
  emptyIcon: {
    width: 46,
    height: 46,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceContainer,
    marginBottom: spacing.md,
  },
  emptyTitle: {
    ...type.headlineSm,
    fontSize: 15,
    textAlign: 'center',
  },
  emptyText: {
    ...type.bodySm,
    fontSize: 11,
    lineHeight: 16,
    textAlign: 'center',
    marginTop: 4,
  },
  primaryBtn: {
    marginTop: spacing.md,
    paddingHorizontal: spacing.xl,
    paddingVertical: 10,
    borderRadius: radii.pill,
    backgroundColor: colors.primaryContainer,
  },
  primaryBtnText: {
    ...type.labelMd,
    fontSize: 10.5,
    color: colors.onPrimaryContainer,
  },
  loading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xxl,
  },
  loadingText: {
    ...type.bodySm,
    color: colors.secondary,
  },
  pressed: {
    opacity: 0.68,
  },
});
