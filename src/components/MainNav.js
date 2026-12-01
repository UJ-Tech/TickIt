import { Link } from 'expo-router';
import { Text, View } from 'react-native';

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
  return (
    <View style={wireframe.nav}>
      <Text>[COMPONENT] MainNav (floating bottom dock)</Text>
      {NAV_ITEMS.map((item) => (
        <Link key={item.href} href={item.href} style={wireframe.navItem}>
          {active === item.label ? `[current] ${item.label}` : item.label}
        </Link>
      ))}
      <QuickAddButton />
    </View>
  );
}
