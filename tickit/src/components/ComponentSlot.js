import { Text, View } from 'react-native';

import { wireframe } from '../styles/wireframe';

export default function ComponentSlot({ name, note }) {
  return (
    // Wireframe-only border/padding. Remove `wireframe.slot` before production.
    <View style={wireframe.slot}>
      <Text>
        [COMPONENT] {name}
        {note ? ` — ${note}` : ''}
      </Text>
    </View>
  );
}
