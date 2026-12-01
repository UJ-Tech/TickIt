import { Text } from 'react-native';

import { wireframe } from '../styles/wireframe';

// Wireframe-only placeholder action. Remove `wireframe.action` styling before production.
export default function ActionText({ children }) {
  return <Text style={wireframe.action}>{children}</Text>;
}
