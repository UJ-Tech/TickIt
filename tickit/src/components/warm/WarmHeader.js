import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useSession } from '../../store/session';
import { useProfile } from '../../store/profile';
import {
  hydrateNotifications,
  notificationUnreadCount,
  useNotifications,
} from '../../store/notifications';
import { useTasks } from '../../store/tasks';
import { useAccent } from '../../theme/accent';
import { colors, radii, shadows, spacing, type } from '../../theme/tokens';
import { initialFor } from '../../utils/profile';
import { BellIcon, SearchIcon, SyncStatusDot } from './WarmIcons';
import BrandLogo from './BrandLogo';

export default function WarmHeader({
  workspace = 'Personal',
  profileLabel,
  onSearch,
}) {
  const router = useRouter();
  const session = useSession();
  const profile = useProfile();
  const notificationState = useNotifications();
  const { syncState } = useTasks();
  const accent = useAccent();
  const initial = profileLabel || initialFor(session.user, profile);
  const hasUnread = notificationUnreadCount(notificationState.items) > 0;
  const synced = syncState !== 'offline';

  useEffect(() => {
    if (session.status === 'authenticated' && !session.demo) {
      hydrateNotifications();
    }
  }, [session.status, session.demo]);

  return (
    <View style={styles.wrap}>
      <View style={styles.left}>
        <BrandLogo size={30} accessibilityLabel="Tickit" />
        <View style={[styles.avatarRing, { borderColor: accent.ring }]}>
          <View style={[styles.avatar, { backgroundColor: accent.soft }]}>
            <Text style={[styles.avatarText, { color: accent.deep }]}>
              {initial}
            </Text>
          </View>
          <View style={styles.statusDot}>
            <SyncStatusDot
              synced={synced}
              size={12}
              borderColor={colors.surface}
            />
          </View>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Switch workspace"
          onPress={() => router.push('/workspace-switcher')}
          style={({ pressed }) => [
            styles.workspaceChip,
            pressed && styles.pressed,
          ]}
        >
          <View
            style={[styles.workspaceDot, { backgroundColor: accent.container }]}
          />
          <Text style={styles.workspaceText} numberOfLines={1}>
            {workspace}
          </Text>
          <Text style={styles.chevron}>{'⌄'}</Text>
        </Pressable>
      </View>

      <View style={styles.right}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Notifications"
          onPress={() => router.push('/notifications')}
          style={({ pressed }) => [styles.iconBtn, pressed && styles.pressed]}
        >
          <BellIcon color={colors.secondary} size={17} />
          {hasUnread ? (
            <View
              style={[styles.badge, { backgroundColor: accent.container }]}
            />
          ) : null}
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Search"
          onPress={onSearch || (() => router.push('/search'))}
          style={({ pressed }) => [styles.iconBtn, pressed && styles.pressed]}
        >
          <SearchIcon color={colors.secondary} size={17} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.xl,
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    flexShrink: 1,
  },
  avatarRing: {
    width: 38,
    height: 38,
    borderRadius: radii.pill,
    borderWidth: 2,
    borderColor: 'rgba(245,158,11,0.4)',
    padding: 2,
    ...shadows.chip,
  },
  avatar: {
    flex: 1,
    borderRadius: radii.pill,
    backgroundColor: '#ffe4b8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: colors.onPrimaryContainer,
    fontWeight: '800',
    fontSize: 14,
  },
  statusDot: {
    position: 'absolute',
    bottom: -2,
    right: -2,
  },
  workspaceChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingLeft: spacing.md,
    paddingRight: spacing.sm,
    paddingVertical: 7,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineFaint,
    maxWidth: 190,
    flexShrink: 1,
    ...shadows.chip,
  },
  workspaceDot: {
    width: 7,
    height: 7,
    borderRadius: radii.pill,
    backgroundColor: colors.primaryContainer,
  },
  workspaceText: {
    ...type.bodySm,
    color: colors.onSurface,
    fontWeight: '700',
    letterSpacing: -0.2,
    flexShrink: 1,
  },
  chevron: {
    color: colors.secondary,
    fontSize: 12,
    fontWeight: '800',
    marginTop: -3,
  },
  right: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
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
    ...shadows.chip,
  },
  badge: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 7,
    height: 7,
    borderRadius: radii.pill,
    backgroundColor: colors.primaryContainer,
    borderWidth: 1.5,
    borderColor: colors.surface,
  },
  pressed: {
    opacity: 0.68,
  },
});
