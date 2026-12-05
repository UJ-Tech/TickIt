import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ScreenFade } from '../components/warm';
import { colors, radii, spacing, type } from '../theme/tokens';

/**
 * Plain-language summary of how Tickit handles account data.
 *
 * These replace the dead "Privacy Policy" / "Terms of Service" labels on the
 * auth screens with something a user can actually read in the app.
 */
const SECTIONS = [
  {
    title: 'What we store',
    body:
      'Your email address, your display name, and the workspaces, tasks, notes and preferences you create in Tickit. Passwords are handled by Supabase Auth and are never stored by this app.',
  },
  {
    title: 'Where it lives',
    body:
      'Account data is stored in the Tickit Supabase project and sent over HTTPS. A local copy of your tasks is kept on this device so the app keeps working offline; it is removed when you sign out.',
  },
  {
    title: 'What we do not do',
    body:
      'We do not sell your data and we do not run ad trackers. Usage analytics is off unless you turn it on in Settings.',
  },
  {
    title: 'Your controls',
    body:
      'You can export a copy of your workspaces from Settings, and you can schedule account deletion from Settings. Deletion is permanent after 14 days and can be cancelled before then.',
  },
  {
    title: 'Contact',
    body:
      'Questions about your data or these terms can go to the address your Tickit workspace owner shared with you.',
  },
];

export default function LegalScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const close = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/sign-in');
  };

  return (
    <ScreenFade style={styles.root}>
      <ScrollView
        style={styles.flex}
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: insets.top + 14,
            paddingBottom: insets.bottom + spacing.xxl,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back"
            onPress={close}
            style={({ pressed }) => [styles.backBtn, pressed && styles.pressed]}
          >
            <Ionicons name="arrow-back" size={18} color={colors.onSurface} />
          </Pressable>

          <View style={styles.headerCopy}>
            <Text style={styles.title}>Privacy &amp; Terms</Text>
            <Text style={styles.subtitle}>How Tickit handles your data</Text>
          </View>
        </View>

        <View style={styles.card}>
          {SECTIONS.map((section, index) => (
            <View
              key={section.title}
              style={[styles.section, index > 0 && styles.sectionDivider]}
            >
              <Text style={styles.sectionTitle}>{section.title}</Text>
              <Text style={styles.sectionBody}>{section.body}</Text>
            </View>
          ))}
        </View>

        <Text style={styles.footnote}>
          This summary reflects what the app currently does. It is not legal
          advice.
        </Text>
      </ScrollView>
    </ScreenFade>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.surface,
  },
  flex: {
    flex: 1,
  },
  content: {
    paddingHorizontal: spacing.xl,
    gap: spacing.lg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  headerCopy: {
    flex: 1,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineFaint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    ...type.headlineSm,
    fontSize: 18,
  },
  subtitle: {
    ...type.bodySm,
    fontSize: 11,
    marginTop: 2,
    color: colors.secondary,
  },
  card: {
    borderRadius: radii.xl,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
    paddingHorizontal: spacing.lg,
  },
  section: {
    paddingVertical: spacing.lg,
    gap: 4,
  },
  sectionDivider: {
    borderTopWidth: 1,
    borderTopColor: colors.outlineSofter,
  },
  sectionTitle: {
    ...type.labelLg,
    fontSize: 12.5,
  },
  sectionBody: {
    ...type.bodySm,
    fontSize: 11.5,
    lineHeight: 17,
    color: colors.secondary,
  },
  footnote: {
    ...type.bodySm,
    fontSize: 10,
    lineHeight: 15,
    color: colors.secondary,
  },
  pressed: {
    opacity: 0.7,
  },
});
