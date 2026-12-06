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

import { ScreenFade, SyncPill } from '../components/warm';
import {
  refreshConflicts,
  resolveConflict,
  syncNow,
  useSync,
} from '../store/sync';
import { hydrateApprovals } from '../store/approvals';
import { hydrateBoards } from '../store/boards';
import { hydrateNotes } from '../store/notes';
import { hydrateTasks } from '../store/tasks';
import { useWorkspace } from '../store/workspace';
import { colors, radii, shadows, spacing, type } from '../theme/tokens';

const ENTITY_LABELS = {
  task: 'Task',
  note: 'Note',
  board: 'Board',
  board_column: 'Board column',
  approval: 'Approval',
  note_checklist: 'Checklist item',
};

/** Re-read every entity store so a resolution shows up everywhere at once. */
function refreshStores() {
  return Promise.all([
    hydrateTasks({ force: true }),
    hydrateNotes({ force: true }),
    hydrateBoards({ force: true }),
    hydrateApprovals({ force: true }),
  ]);
}

const RESOLUTIONS = [
  { key: 'keep_mine', label: 'Keep mine', tone: 'primary' },
  { key: 'keep_theirs', label: 'Keep theirs', tone: 'secondary' },
  { key: 'keep_both', label: 'Keep both', tone: 'secondary' },
];

function payloadPreview(payload) {
  if (!payload) return 'No details';
  return (
    payload.title ||
    payload.content ||
    payload.label ||
    payload.status ||
    'No details'
  );
}

function formatWhen(value) {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleString();
}

/**
 * Review edits that changed in two places. Conflicts are recorded by the sync
 * push endpoint; resolving one applies the chosen version server-side.
 */
export default function ConflictReviewScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const workspace = useWorkspace();
  const sync = useSync();

  const [loading, setLoading] = useState(Boolean(workspace.id));
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    if (!workspace.id) return undefined;

    refreshConflicts().finally(() => {
      if (active) setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [workspace.id]);

  function close() {
    if (router.canGoBack()) router.back();
    else router.replace('/settings');
  }

  async function retry() {
    setError('');
    const result = await syncNow();

    if (!result.ok) {
      setError(result.message || 'Unable to sync right now.');
      return;
    }

    await refreshStores();
    await refreshConflicts();
  }

  async function choose(conflict, resolution) {
    if (busyId) return;

    setBusyId(conflict.id);
    setError('');

    const result = await resolveConflict(conflict.id, resolution);

    if (!result.ok) {
      setError(result.message);
    } else {
      await refreshStores();
    }

    setBusyId(null);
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
            accessibilityLabel="Back"
            onPress={close}
            style={({ pressed }) => [
              styles.iconBtn,
              pressed && styles.pressed,
            ]}
          >
            <Ionicons name="arrow-back" size={18} color={colors.onSurface} />
          </Pressable>

          <View style={styles.headerCopy}>
            <Text style={styles.headerTitle}>Conflict review</Text>
            <Text style={styles.headerSub}>
              Resolve edits made in two places
            </Text>
          </View>
        </View>

        {!workspace.id ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Conflicts need an account</Text>
            <Text style={styles.cardDesc}>
              You are exploring the demo. Sign in to sync a workspace and review
              version conflicts.
            </Text>
          </View>
        ) : loading ? (
          <View style={styles.loading}>
            <ActivityIndicator size="small" color={colors.primary} />
            <Text style={styles.loadingText}>Checking for conflicts…</Text>
          </View>
        ) : (
          <>
            <View style={styles.statusRow}>
              <View>
                <Text style={styles.statusTitle}>
                  {sync.conflicts.length === 0
                    ? 'Everything is in sync'
                    : `${sync.conflicts.length} open ${
                        sync.conflicts.length === 1 ? 'conflict' : 'conflicts'
                      }`}
                </Text>
                <Text style={styles.statusMeta}>
                  {sync.outbox.length > 0
                    ? `${sync.outbox.length} queued ${
                        sync.outbox.length === 1 ? 'edit' : 'edits'
                      }`
                    : 'No queued edits'}
                  {sync.lastSyncedAt
                    ? ` · synced ${formatWhen(sync.lastSyncedAt)}`
                    : ''}
                </Text>
              </View>

              <SyncPill state={sync.syncState} onRetry={retry} />
            </View>

            {error || sync.error ? (
              <Text style={styles.error}>{error || sync.error}</Text>
            ) : null}

            {sync.conflicts.length === 0 ? (
              <View style={styles.emptyCard}>
                <View style={styles.emptyIcon}>
                  <Ionicons
                    name="cloud-done-outline"
                    size={22}
                    color={colors.emerald}
                  />
                </View>
                <Text style={styles.emptyTitle}>No conflicts to resolve</Text>
                <Text style={styles.emptyText}>
                  Edits from this device have synced cleanly with{' '}
                  {workspace.name}.
                </Text>
              </View>
            ) : (
              sync.conflicts.map((conflict) => {
                const busy = busyId === conflict.id;

                return (
                  <View key={conflict.id} style={styles.card}>
                    <View style={styles.cardHeader}>
                      <View style={styles.badge}>
                        <Text style={styles.badgeText}>
                          {ENTITY_LABELS[conflict.entity_type] ||
                            conflict.entity_type}
                        </Text>
                      </View>
                      {conflict.created_at ? (
                        <Text style={styles.cardMeta}>
                          {formatWhen(conflict.created_at)}
                        </Text>
                      ) : null}
                    </View>

                    <Text style={styles.cardTitle}>
                      {payloadPreview(conflict.client_payload) !== 'No details'
                        ? payloadPreview(conflict.client_payload)
                        : payloadPreview(conflict.server_payload)}
                    </Text>
                    <Text style={styles.cardMeta}>
                      Device v{conflict.base_version} · Workspace v
                      {conflict.server_version}
                    </Text>

                    <View style={styles.compareRow}>
                      <View style={styles.compareCol}>
                        <Text style={styles.compareLabel}>THIS DEVICE</Text>
                        <Text style={styles.compareValue} numberOfLines={3}>
                          {payloadPreview(conflict.client_payload)}
                        </Text>
                      </View>
                      <View style={styles.compareCol}>
                        <Text style={styles.compareLabel}>WORKSPACE</Text>
                        <Text style={styles.compareValue} numberOfLines={3}>
                          {payloadPreview(conflict.server_payload)}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.actions}>
                      {RESOLUTIONS.map((item) => (
                        <Pressable
                          key={item.key}
                          accessibilityRole="button"
                          accessibilityLabel={item.label}
                          accessibilityState={{ disabled: Boolean(busyId) }}
                          disabled={Boolean(busyId)}
                          onPress={() => choose(conflict, item.key)}
                          style={({ pressed }) => [
                            styles.actionBtn,
                            item.tone === 'primary' && styles.actionPrimary,
                            pressed && styles.pressed,
                          ]}
                        >
                          {busy ? (
                            <ActivityIndicator
                              size="small"
                              color={
                                item.tone === 'primary'
                                  ? colors.onPrimaryContainer
                                  : colors.primary
                              }
                            />
                          ) : (
                            <Text
                              style={[
                                styles.actionText,
                                item.tone === 'primary' &&
                                  styles.actionTextPrimary,
                              ]}
                            >
                              {item.label}
                            </Text>
                          )}
                        </Pressable>
                      ))}
                    </View>

                    <Text style={styles.footnote}>
                      Keep both duplicates this device&apos;s version as a
                      separate copy.
                    </Text>
                  </View>
                );
              })
            )}
          </>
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
    gap: spacing.lg,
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
    color: colors.secondary,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  statusTitle: {
    ...type.labelLg,
    color: colors.onSurface,
  },
  statusMeta: {
    ...type.bodySm,
    fontSize: 10.5,
    color: colors.secondary,
    marginTop: 2,
  },
  card: {
    padding: spacing.lg,
    borderRadius: radii.xl,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
    ...shadows.card,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  badge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radii.pill,
    backgroundColor: colors.amberSoft,
  },
  badgeText: {
    ...type.labelSm,
    color: colors.primary,
  },
  cardTitle: {
    ...type.headlineSm,
    fontSize: 16,
    marginTop: spacing.xs,
  },
  cardMeta: {
    ...type.bodySm,
    fontSize: 10.5,
    color: colors.secondary,
    marginTop: 2,
  },
  compareRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  compareCol: {
    flex: 1,
    padding: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceContainer,
  },
  compareLabel: {
    ...type.labelSm,
    color: colors.secondary,
    letterSpacing: 0.5,
  },
  compareValue: {
    ...type.bodySm,
    color: colors.onSurface,
    marginTop: 4,
    lineHeight: 16,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  actionBtn: {
    flex: 1,
    height: 42,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.outlineFaint,
    backgroundColor: colors.surfaceContainer,
  },
  actionPrimary: {
    backgroundColor: colors.primaryContainer,
    borderColor: colors.primaryContainer,
  },
  actionText: {
    ...type.labelSm,
    fontSize: 10.5,
    color: colors.primary,
  },
  actionTextPrimary: {
    color: colors.onPrimaryContainer,
  },
  footnote: {
    ...type.bodySm,
    fontSize: 10,
    color: colors.secondary,
    marginTop: spacing.sm,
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
    backgroundColor: colors.emeraldSoft,
    marginBottom: spacing.md,
  },
  emptyTitle: {
    ...type.headlineSm,
    fontSize: 16,
  },
  emptyText: {
    ...type.bodySm,
    color: colors.secondary,
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 17,
  },
  error: {
    ...type.bodySm,
    color: '#ba1a1a',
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
