import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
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
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../api/client';
import { ScreenFade, WarmBottomBar } from '../components/warm';
import { useSession } from '../store/session';
import { useTasks } from '../store/tasks';
import { colors, radii, shadows, spacing, type } from '../theme/tokens';

const KIND_STYLES = {
  assignment: { label: 'ASSIGNMENT', bg: colors.amberSoft, fg: '#8a5a00' },
  approval: { label: 'APPROVAL', bg: '#b8f5d8', fg: '#006c49' },
  mention: { label: 'MENTION', bg: colors.surfaceContainer, fg: colors.secondary },
  rule: { label: 'RULE', bg: '#e7e0ff', fg: '#4c3aa8' },
  sync: { label: 'SYNC', bg: '#dbe9ff', fg: '#1d4ed8' },
};

const KIND_ICONS = {
  assignment: 'checkbox-outline',
  approval: 'shield-checkmark-outline',
  mention: 'chatbubble-ellipses-outline',
  rule: 'flash-outline',
  sync: 'sync-outline',
};

const DEMO_NOW = Date.now();

function timeAgo(value) {
  if (!value) return '';

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';

  const minutes = Math.round((Date.now() - date.getTime()) / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  if (minutes < 1440) return `${Math.round(minutes / 60)}h ago`;
  return `${Math.round(minutes / 1440)}d ago`;
}

async function openTarget(notification, router) {
  const route = notification.target_route;
  if (!route) return;

  const pathname = route.startsWith('/') ? route : `/${route}`;
  const params = notification.target_id ? { id: notification.target_id } : null;

  if (params) {
    router.push({ pathname, params });
    return;
  }

  router.push(pathname);
}

export default function NotificationsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const session = useSession();
  const { tasks } = useTasks();
  const demo = session.demo;

  const demoNotifications = useMemo(() => {
    const assignment = tasks.find((task) => task.id === 'draft-shells');
    const approval = tasks.find((task) => task.id === 'recipe-trigger');
    const items = [];

    if (assignment) {
      items.push({
        id: 'demo-assignment',
        kind: 'assignment',
        title: assignment.title,
        body: 'Assigned to you for this week.',
        target_route: '/task-edit',
        target_id: assignment.id,
        read_at: null,
        created_at: new Date(DEMO_NOW - 12 * 60 * 1000).toISOString(),
      });
    }

    if (approval) {
      items.push({
        id: 'demo-approval',
        kind: 'approval',
        title: 'Approve “Q4 Marketing Deliverables” for Ops B',
        body: 'Elena Vance asked for a publish decision on the client note.',
        target_route: '/tray',
        target_id: null,
        read_at: null,
        created_at: new Date(DEMO_NOW - 26 * 60 * 1000).toISOString(),
      });
    }

    items.push({
      id: 'demo-mention',
      kind: 'mention',
      title: 'Lena mentioned you in #design-system',
      body: '“Can you confirm the dock spacing?”',
      target_route: '/channels',
      target_id: null,
      read_at: null,
      created_at: new Date(DEMO_NOW - 8 * 60 * 1000).toISOString(),
    });

    return items;
  }, [tasks]);

  const [notifications, setNotifications] = useState(
    demo ? demoNotifications : [],
  );
  const [loading, setLoading] = useState(
    !demo && session.status === 'authenticated',
  );
  const [markingAll, setMarkingAll] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    if (demo || session.status !== 'authenticated') return undefined;

    fetchNotifications()
      .then((data) => {
        if (active) setNotifications(data?.notifications ?? []);
      })
      .catch((err) => {
        if (active) setError(err?.message || 'Unable to load notifications.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [demo, session.status]);

  const unreadCount = notifications.filter((item) => !item.read_at).length;

  async function markRead(notification) {
    if (notification.read_at) return;

    setNotifications((current) =>
      current.map((item) =>
        item.id === notification.id
          ? { ...item, read_at: new Date().toISOString() }
          : item,
      ),
    );

    if (demo) return;

    try {
      await markNotificationRead(notification.id);
    } catch {
      // The local read state is still useful for this session.
    }
  }

  async function open(notification) {
    await markRead(notification);

    try {
      await openTarget(notification, router);
    } catch {
      setError('That notification points at a screen that is not available.');
    }
  }

  async function markAll() {
    if (markingAll || unreadCount === 0) return;

    setMarkingAll(true);
    setError('');

    const previous = notifications;
    setNotifications((current) =>
      current.map((item) => ({
        ...item,
        read_at: item.read_at || new Date().toISOString(),
      })),
    );

    if (!demo) {
      try {
        await markAllNotificationsRead();
      } catch (err) {
        setNotifications(previous);
        setError(err?.message || 'Unable to mark notifications read.');
      }
    }

    setMarkingAll(false);
  }

  return (
    <ScreenFade style={styles.root}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: insets.top + 14,
            paddingBottom: insets.bottom + 200,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <View style={styles.headerCopy}>
            <Text style={styles.title}>Notifications</Text>
            <Text style={styles.subtitle}>
              Only the things that need a person’s attention
            </Text>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Mark all read"
            accessibilityState={{
              disabled: markingAll || unreadCount === 0,
            }}
            disabled={markingAll || unreadCount === 0}
            onPress={markAll}
            style={({ pressed }) => [
              styles.markBtn,
              unreadCount === 0 && styles.markBtnRead,
              pressed && styles.pressed,
            ]}
          >
            {markingAll ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <Text
                style={[
                  styles.markText,
                  unreadCount === 0 && styles.markTextRead,
                ]}
              >
                {unreadCount === 0 ? 'All read' : 'Mark all read'}
              </Text>
            )}
          </Pressable>
        </View>

        {unreadCount > 0 ? (
          <View style={styles.statusRow}>
            <View style={styles.unreadPill} />
            <Text style={styles.statusText}>
              {unreadCount} unread
              {demo ? ' · demo' : ''}
            </Text>
          </View>
        ) : null}

        {error ? <Text style={styles.error}>{error}</Text> : null}

        {loading ? (
          <View style={styles.loading}>
            <ActivityIndicator size="small" color={colors.primary} />
            <Text style={styles.loadingText}>Loading notifications…</Text>
          </View>
        ) : notifications.length === 0 ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIcon}>
              <Ionicons
                name="notifications-off-outline"
                size={22}
                color={colors.secondary}
              />
            </View>
            <Text style={styles.emptyTitle}>Nothing needs you right now</Text>
            <Text style={styles.emptyText}>
              Assignments, approvals and mentions will land here.
            </Text>
          </View>
        ) : (
          notifications.map((notification) => {
            const tone = KIND_STYLES[notification.kind] || KIND_STYLES.sync;
            const unread = !notification.read_at;

            return (
              <Pressable
                key={notification.id}
                accessibilityRole="button"
                accessibilityLabel={`Open notification ${notification.title}`}
                onPress={() => open(notification)}
                style={({ pressed }) => [
                  styles.card,
                  unread && styles.cardUnread,
                  pressed && styles.pressed,
                ]}
              >
                <View style={styles.cardTop}>
                  <View
                    style={[styles.badge, { backgroundColor: tone.bg }]}
                  >
                    <Ionicons
                      name={KIND_ICONS[notification.kind] || 'notifications-outline'}
                      size={10}
                      color={tone.fg}
                    />
                    <Text style={[styles.badgeText, { color: tone.fg }]}>
                      {tone.label}
                    </Text>
                  </View>

                  <View style={styles.cardTopRight}>
                    {unread ? <View style={styles.dot} /> : null}
                    <Text style={styles.when}>
                      {timeAgo(notification.created_at)}
                    </Text>
                  </View>
                </View>

                <Text style={styles.cardTitle}>{notification.title}</Text>
                {notification.body ? (
                  <Text style={styles.cardBody} numberOfLines={3}>
                    {notification.body}
                  </Text>
                ) : null}

                {notification.target_route ? (
                  <View style={styles.openRow}>
                    <Text style={styles.openText}>Open</Text>
                    <Ionicons
                      name="arrow-forward"
                      size={12}
                      color={colors.primary}
                    />
                  </View>
                ) : null}
              </Pressable>
            );
          })
        )}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back to today"
          onPress={() => {
            if (router.canGoBack()) router.back();
            else router.replace('/today');
          }}
          style={({ pressed }) => [
            styles.closeLink,
            pressed && styles.pressed,
          ]}
        >
          <Text style={styles.closeText}>Close</Text>
        </Pressable>
      </ScrollView>

      <View
        style={[
          styles.bottomWrap,
          { paddingBottom: Math.max(insets.bottom, 12) },
        ]}
        pointerEvents="box-none"
      >
        <WarmBottomBar active="Today" />
      </View>
    </ScreenFade>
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
    gap: spacing.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  headerCopy: {
    flex: 1,
  },
  title: {
    ...type.headlineMobile,
    fontSize: 22,
    lineHeight: 28,
  },
  subtitle: {
    ...type.bodySm,
    fontSize: 10.5,
    marginTop: 2,
    maxWidth: 230,
  },
  markBtn: {
    minWidth: 92,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainer,
  },
  markBtnRead: {
    backgroundColor: colors.emeraldSoft,
  },
  markText: {
    ...type.labelMd,
    fontSize: 10,
    color: colors.onSecondaryContainer,
  },
  markTextRead: {
    color: colors.emerald,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  unreadPill: {
    width: 7,
    height: 7,
    borderRadius: radii.pill,
    backgroundColor: colors.primaryContainer,
  },
  statusText: {
    ...type.labelSm,
    fontSize: 9,
    letterSpacing: 0.4,
    color: colors.secondary,
  },
  card: {
    padding: spacing.lg,
    borderRadius: radii.xl,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
    gap: spacing.sm,
    ...shadows.card,
  },
  cardUnread: {
    borderColor: colors.outlineVariant,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radii.pill,
  },
  badgeText: {
    ...type.labelSm,
    fontSize: 8.5,
  },
  cardTopRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.primaryContainer,
  },
  when: {
    ...type.labelSm,
    fontSize: 9,
    letterSpacing: 0,
    color: colors.secondary,
  },
  cardTitle: {
    ...type.headlineSm,
    fontSize: 14,
    lineHeight: 19,
  },
  cardBody: {
    ...type.bodySm,
    fontSize: 11,
    lineHeight: 16,
  },
  openRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: spacing.xxs,
  },
  openText: {
    ...type.labelSm,
    fontSize: 9.5,
    letterSpacing: 0,
    color: colors.primary,
  },
  closeLink: {
    alignItems: 'center',
    paddingVertical: spacing.md,
  },
  closeText: {
    ...type.labelMd,
    fontSize: 11,
    color: colors.secondary,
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
  error: {
    ...type.bodySm,
    fontSize: 10.5,
    color: '#ba1a1a',
  },
  pressed: {
    opacity: 0.7,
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
