import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ScreenFade } from '../components/warm';
import { colors, radii, spacing, type } from '../theme/tokens';

const PRIVACY = [
  {
    title: 'Information in Tickit',
    body: 'Tickit stores the account details you provide and the workspaces, tasks, notes, focus sessions and preferences you create. Supabase Auth handles passwords; Tickit does not store your password.',
  },
  {
    title: 'Storage and syncing',
    body: 'When you sign in, your account data is stored in Tickit’s Supabase service and sent over HTTPS. Tickit can keep a local task copy on your device for offline work. Changes made offline sync when a connection is available. Signing out removes the local task cache.',
  },
  {
    title: 'How information is used',
    body: 'Your information is used to provide task planning, focus sessions, reminders, workspace collaboration and account support. Tickit does not sell your personal data or use advertising trackers.',
  },
  {
    title: 'Your controls',
    body: 'Settings lets you manage your offline copy, export available workspace data and schedule account deletion. The deletion flow shows its timing and cancellation options before you confirm.',
  },
  {
    title: 'Shared workspaces',
    body: 'Workspace members may see tasks, notes and activity shared in that workspace. Avoid adding information you do not want those members to access.',
  },
];

const TERMS = [
  {
    title: 'Using Tickit',
    body: 'Tickit helps you organize tasks, plan focus time and collaborate in workspaces. You are responsible for the information you add and for keeping your account credentials secure.',
  },
  {
    title: 'Workspaces and collaboration',
    body: 'Workspace owners and administrators manage membership and workspace settings. You may only access workspaces and information you are authorized to use. Shared task details and activity can be visible to workspace members.',
  },
  {
    title: 'Your content',
    body: 'You keep your rights to the tasks, notes and other content you add. You give Tickit permission to store, sync and display that content as needed to provide the service to you and your workspace.',
  },
  {
    title: 'Availability and data',
    body: 'Offline access depends on the local copy available on your device. Syncing requires a network connection and may be delayed. Keep exports or other backups for information you cannot afford to lose.',
  },
  {
    title: 'Responsible use',
    body: 'Do not misuse Tickit, interfere with its operation, attempt to access another person’s account or workspace, or use the service unlawfully. We may restrict access when needed to protect users or the service.',
  },
  {
    title: 'Changes and account closure',
    body: 'We may update Tickit or these terms as the service changes. The current version is shown here. You can stop using Tickit and manage account deletion from Settings; workspace data may also be subject to your workspace owner’s retention choices.',
  },
];

export default function LegalScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams();
  const section = params.section === 'terms' ? 'terms' : 'privacy';
  const isTerms = section === 'terms';
  const sections = isTerms ? TERMS : PRIVACY;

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
          { paddingTop: insets.top + 14, paddingBottom: insets.bottom + spacing.xxl },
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
            <Text style={styles.title}>{isTerms ? 'Terms and Conditions' : 'Privacy Policy'}</Text>
            <Text style={styles.subtitle}>{isTerms ? 'Guidelines for using Tickit' : 'How Tickit handles your information'}</Text>
          </View>
        </View>

        <View style={styles.tabs} accessibilityRole="tablist">
          <Pressable
            accessibilityRole="tab"
            accessibilityState={{ selected: !isTerms }}
            onPress={() => router.replace('/legal?section=privacy')}
            style={[styles.tab, !isTerms && styles.activeTab]}
          >
            <Text style={[styles.tabText, !isTerms && styles.activeTabText]}>Privacy</Text>
          </Pressable>
          <Pressable
            accessibilityRole="tab"
            accessibilityState={{ selected: isTerms }}
            onPress={() => router.replace('/legal?section=terms')}
            style={[styles.tab, isTerms && styles.activeTab]}
          >
            <Text style={[styles.tabText, isTerms && styles.activeTabText]}>Terms</Text>
          </Pressable>
        </View>

        <View style={styles.card}>
          {sections.map((item, index) => (
            <View key={item.title} style={[styles.section, index > 0 && styles.sectionDivider]}>
              <Text style={styles.sectionTitle}>{item.title}</Text>
              <Text style={styles.sectionBody}>{item.body}</Text>
            </View>
          ))}
        </View>
        <Text style={styles.footnote}>
          These plain-language notices describe Tickit’s current app behavior and are not a substitute for legal advice.
        </Text>
      </ScrollView>
    </ScreenFade>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  flex: { flex: 1 },
  content: { paddingHorizontal: spacing.xl, gap: spacing.lg },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  headerCopy: { flex: 1 },
  backBtn: {
    width: 38, height: 38, borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainerLowest, borderWidth: 1,
    borderColor: colors.outlineFaint, alignItems: 'center', justifyContent: 'center',
  },
  title: { ...type.headlineSm, fontSize: 18 },
  subtitle: { ...type.bodySm, fontSize: 11, marginTop: 2, color: colors.secondary },
  tabs: {
    flexDirection: 'row', padding: 4, gap: 4,
    borderRadius: radii.pill, backgroundColor: colors.surfaceContainer,
  },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 9, borderRadius: radii.pill },
  activeTab: { backgroundColor: colors.surfaceContainerLowest },
  tabText: { ...type.labelMd, color: colors.secondary },
  activeTabText: { color: colors.onSurface },
  card: {
    borderRadius: radii.xl, backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1, borderColor: colors.outlineSofter, paddingHorizontal: spacing.lg,
  },
  section: { paddingVertical: spacing.lg, gap: 4 },
  sectionDivider: { borderTopWidth: 1, borderTopColor: colors.outlineSofter },
  sectionTitle: { ...type.labelLg, fontSize: 12.5 },
  sectionBody: { ...type.bodySm, fontSize: 11.5, lineHeight: 17, color: colors.secondary },
  footnote: { ...type.bodySm, fontSize: 10, lineHeight: 15, color: colors.secondary },
  pressed: { opacity: 0.7 },
});
