import { Tabs } from 'expo-router';

import { colors } from '../../theme/tokens';

/**
 * Persistent tab navigator.
 *
 * The five dock destinations stay mounted while you move between them, so
 * scroll position, filters and day selection survive a tab switch and the
 * screens no longer re-animate as if they were loading for the first time.
 * Each screen renders its own floating dock, so the default tab bar is hidden.
 */
export default function TabsLayout() {
  return (
    <Tabs
      backBehavior="none"
      screenOptions={{
        headerShown: false,
        lazy: false,
        sceneStyle: { backgroundColor: colors.surface },
      }}
      tabBar={() => null}
    >
      <Tabs.Screen name="today" options={{ title: 'Today' }} />
      <Tabs.Screen name="timeline" options={{ title: 'Timeline' }} />
      <Tabs.Screen name="tray" options={{ title: 'Tray' }} />
      <Tabs.Screen name="boards" options={{ title: 'Boards' }} />
      <Tabs.Screen name="me" options={{ title: 'Me' }} />
    </Tabs>
  );
}
