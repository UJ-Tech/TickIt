import { Link } from 'expo-router';
import { ScrollView, Text } from 'react-native';

import { wireframe } from '../styles/wireframe';
import ScreenFade from './warm/ScreenFade';

export default function Screen({
  title,
  route,
  purpose,
  backHref,
  backLabel = 'Back',
  children,
}) {
  return (
    <ScreenFade>
      <ScrollView
        // Wireframe-only scroll/full-height. Remove `wireframe.*` before production.
        style={wireframe.screen}
        contentContainerStyle={wireframe.content}
        keyboardShouldPersistTaps="handled"
      >
        <Text>TICKIT / {route}</Text>
        <Text style={wireframe.heading}>{title}</Text>
        <Text>{purpose}</Text>
        {backHref ? (
          <Link href={backHref} style={wireframe.action}>
            ← {backLabel}
          </Link>
        ) : null}
        <Text>{'\n'}Screen components, in order:</Text>
        {children}
      </ScrollView>
    </ScreenFade>
  );
}
