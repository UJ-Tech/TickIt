import { Link } from 'expo-router';
import { Text } from 'react-native';

import { wireframe } from '../styles/wireframe';

export default function QuickAddButton() {
  return (
    <Link href="/quick-add" style={wireframe.quickAdd}>
      <Text style={wireframe.quickAddPlus}>+</Text>
      <Text> [COMPONENT] QuickAddButton — open Quick Add</Text>
    </Link>
  );
}
