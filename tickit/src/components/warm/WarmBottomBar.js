import { usePathname, useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { navigateTab } from '../../navigation/tabs';
import { formatFocusClock, toggleFocus, useFocus } from '../../store/focus';
import { useTasks } from '../../store/tasks';

import { colors, radii, shadows, spacing } from '../../theme/tokens';
import {
  BoardsIcon,
  CalendarIcon,
  MeIcon,
  PlayPauseGlyph,
  TimelineIcon,
  TimerRing,
  TrayIcon,
} from './WarmIcons';

const DOCK_ITEMS = [
  { key: 'Today', href: '/today', Icon: CalendarIcon },
  { key: 'Timeline', href: '/timeline', Icon: TimelineIcon },
  { key: 'Tray', href: '/tray', Icon: TrayIcon },
  { key: 'Boards', href: '/boards', Icon: BoardsIcon },
  { key: 'Me', href: '/me', Icon: MeIcon },
];

export function FocusBar({ onToggle } = {}) {
  const router = useRouter();
  const session = useFocus();
  const { tasks } = useTasks();

  // Always reflects the single shared session, so the bar shows the same
  // clock and task on every screen instead of per-screen demo values.
  const running = session.running;
  const time = formatFocusClock(session.remaining);
  const paused = !running && session.remaining > 0 && session.remaining < session.total;
  const label = running ? 'Deep Focus' : paused ? 'Paused' : 'Ready';
  const activeTask = tasks.find((task) => task.id === session.taskId);
  const title = activeTask?.title || 'No focus session';

  const openSession = () => {
    if (session.taskId) {
      router.push({ pathname: '/task-focus', params: { id: session.taskId } });
      return;
    }

    router.push('/task-focus');
  };

  return (
    <View style={styles.focusBar}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Open current focus session"
        onPress={openSession}
        style={({ pressed }) => [
          styles.focusLeft,
          pressed && styles.pressed,
        ]}
      >
        <View style={styles.ringWrap}>
          <TimerRing size={32} />
        </View>
        <View style={styles.focusCopy}>
          <View style={styles.focusTopRow}>
            <Text style={styles.focusTime}>{time}</Text>
            <Text style={styles.focusLabel} numberOfLines={1}>
              {label}
            </Text>
          </View>
          <Text style={styles.focusTitle} numberOfLines={1}>
            {title}
          </Text>
        </View>
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={running ? 'Pause focus timer' : 'Resume focus timer'}
        onPress={onToggle ?? toggleFocus}
        style={({ pressed }) => [
          styles.timerBtn,
          pressed && styles.timerPressed,
        ]}
      >
        <PlayPauseGlyph running={running} />
      </Pressable>
    </View>
  );
}

export function BottomDock({ active = 'Today' }) {
  const pathname = usePathname();
  const router = useRouter();

  return (
    <View style={styles.dock}>
      {DOCK_ITEMS.slice(0, 2).map((item) => (
        <DockItem
          key={item.key}
          item={item}
          active={active}
          onPress={() => navigateTab(router, pathname, item.href)}
        />
      ))}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Quick add"
        onPress={() => router.push('/quick-add')}
        style={({ pressed }) => [styles.addBtn, pressed && styles.addPressed]}
      >
        <Text style={styles.addGlyph}>{'+'}</Text>
      </Pressable>

      {DOCK_ITEMS.slice(2).map((item) => (
        <DockItem
          key={item.key}
          item={item}
          active={active}
          onPress={() => navigateTab(router, pathname, item.href)}
        />
      ))}
    </View>
  );
}

function DockItem({ item, active, onPress }) {
  const isActive = item.key === active;
  const tint = isActive ? colors.primaryContainer : '#c8c5ca';
  const { Icon } = item;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={item.key}
      accessibilityState={{ selected: isActive }}
      onPress={onPress}
      style={({ pressed }) => [styles.dockItem, pressed && styles.pressed]}
    >
      <Icon color={tint} size={18} />
      <Text
        style={[styles.dockLabel, isActive && styles.dockLabelActive]}
        numberOfLines={1}
      >
        {item.key}
      </Text>
      <View style={[styles.dockDot, !isActive && styles.dockDotHidden]} />
    </Pressable>
  );
}

export default function WarmBottomBar(props) {
  return (
    <View style={styles.barWrap}>
      <FocusBar {...props} />
      <BottomDock active={props.active} />
    </View>
  );
}

const styles = StyleSheet.create({
  barWrap: {
    gap: 10,
    width: '100%',
  },
  focusBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    backgroundColor: colors.inverseSurface,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    paddingVertical: 9,
    paddingLeft: spacing.md,
    paddingRight: spacing.sm,
    ...shadows.floating,
  },
  focusLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  ringWrap: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  focusCopy: {
    flex: 1,
  },
  focusTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  focusTime: {
    color: colors.white,
    fontSize: 12.5,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  focusLabel: {
    color: colors.primaryContainer,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1,
    textTransform: 'uppercase',
    flexShrink: 1,
  },
  focusTitle: {
    color: colors.white70,
    fontSize: 10.5,
    marginTop: 1,
  },
  timerBtn: {
    width: 32,
    height: 32,
    borderRadius: radii.pill,
    backgroundColor: colors.primaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.accent,
  },
  timerPressed: {
    transform: [{ scale: 0.92 }],
  },
  dock: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.inverseSurface,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.xs,
    ...shadows.floating,
  },
  dockItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 5,
    gap: 2,
  },
  dockLabel: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: -0.1,
    color: '#c8c5ca',
  },
  dockLabelActive: {
    color: colors.primaryContainer,
  },
  dockDot: {
    width: 4,
    height: 4,
    borderRadius: radii.pill,
    backgroundColor: colors.primaryContainer,
  },
  dockDotHidden: {
    backgroundColor: 'transparent',
  },
  addBtn: {
    width: 42,
    height: 42,
    borderRadius: radii.pill,
    backgroundColor: colors.primaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 2,
    ...shadows.accent,
  },
  addPressed: {
    transform: [{ scale: 0.92 }],
  },
  addGlyph: {
    color: colors.onPrimaryFixed,
    fontSize: 24,
    fontWeight: '800',
    marginTop: -2,
  },
  pressed: {
    opacity: 0.7,
  },
});
