import { usePathname, useRouter } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { navigateTab } from '../navigation/tabs';
import { wireframe } from '../styles/wireframe';
import QuickAddButton from './QuickAddButton';

const NAV_ITEMS = [
  { href: '/today', label: 'Today' },
  { href: '/timeline', label: 'Timeline' },
  { href: '/tray', label: 'Tray' },
  { href: '/boards', label: 'Boards' },
  { href: '/me', label: 'Me' },
];

export default function MainNav({ active }) {
  const router = useRouter();
  const pathname = usePathname();

  return (
    <View style={wireframe.nav}>
      <Text>[COMPONENT] MainNav (floating bottom dock)</Text>
      {NAV_ITEMS.map((item) => (
        <Pressable
          key={item.href}
          accessibilityRole="button"
          accessibilityLabel={item.label}
          accessibilityState={{ selected: active === item.label }}
          onPress={() => navigateTab(router, pathname, item.href)}
          style={wireframe.navItem}
        >
          <Text>
            {active === item.label ? `[current] ${item.label}` : item.label}
          </Text>
        </Pressable>
      ))}
      <QuickAddButton />
    </View>
  );
}
