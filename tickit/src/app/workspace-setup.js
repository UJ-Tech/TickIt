import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ScreenFade } from '../components/warm';
import { hydrateTasks } from '../store/tasks';
import {
  completeWorkspaceSetup,
  hydrateWorkspaces,
  useWorkspace,
} from '../store/workspace';
import { colors, radii, shadows, spacing, type } from '../theme/tokens';

const MODES = [
  {
    id: 'solo',
    title: 'Personal',
    icon: 'person-outline',
    iconActive: 'person',
    recommended: true,
    description:
      'Just you: tasks, focus sprints, and streaks in one private space.',
  },
  {
    id: 'team',
    title: 'Team',
    icon: 'people-outline',
    iconActive: 'people',
    description:
      'Shared boards, live focus presence, and reviews for people you invite.',
  },
];

const ACCENTS = [
  { id: 'amber', label: 'Amber', color: colors.primaryContainer },
  { id: 'coral', label: 'Coral', color: '#f87171' },
  { id: 'emerald', label: 'Emerald', color: colors.tertiaryContainer },
  { id: 'lavender', label: 'Lavender', color: '#c084fc' },
  { id: 'sky', label: 'Sky', color: '#38bdf8' },
];

const CADENCES = [
  { id: '25', label: '25m Classic', breakLabel: '5m Short Break • 15m Long Break' },
  { id: '45', label: '45m Deep', breakLabel: '10m Short Break • 20m Long Break' },
  { id: '50', label: '50m Flow', breakLabel: '10m Short Break • 25m Long Break' },
];

export default function WorkspaceSetupScreen() {
  const workspace = useWorkspace();

  // Re-mount when the active workspace changes so form drafts are initialized
  // from the current central record without a state-setting effect.
  return (
    <WorkspaceSetupForm
      key={`${workspace.id || 'new'}-${workspace.ready ? 'ready' : 'loading'}`}
      workspace={workspace}
    />
  );
}

function WorkspaceSetupForm({ workspace }) {
  const router = useRouter();

  // Reached from the workspace switcher to tune the active space, so every
  // field starts from what the account already stored.
  const [mode, setMode] = useState(workspace.mode === 'team' ? 'team' : 'solo');
  const [name, setName] = useState(workspace.name);
  const [accent, setAccent] = useState(workspace.accent);
  const [cadence, setCadence] = useState(String(workspace.cadence || '45'));
  const [beacon, setBeacon] = useState(Boolean(workspace.beacon));
  const [nameError, setNameError] = useState('');
  const [saving, setSaving] = useState(false);
  const isNewWorkspace = !workspace.id;

  const activeCadence =
    CADENCES.find((item) => item.id === cadence) ?? CADENCES[1];

  function handleBack() {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/today');
    }
  }

  async function persist(configured) {
    if (saving) return;
    setSaving(true);

    // The personal space already exists by default; this patches whichever
    // space is active, then re-reads the row so the app shows what was stored.
    const snapshot = await completeWorkspaceSetup({
      name: name.trim() || 'Personal',
      mode,
      accent,
      cadence,
      beacon,
      configured,
    });

    if (snapshot?.error || snapshot?.syncState === 'offline') {
      setSaving(false);
      setNameError(snapshot?.error || 'Unable to save this workspace.');
      return;
    }

    const hydrated = await hydrateWorkspaces({ force: true });
    if (hydrated?.error || hydrated?.syncState === 'offline') {
      setSaving(false);
      setNameError(hydrated?.error || 'Unable to verify the workspace save.');
      return;
    }
    await hydrateTasks({ force: true });

    router.replace('/today');
  }

  function handleComplete() {
    if (!name.trim()) {
      setNameError('Give your workspace a name to continue.');
      return;
    }
    persist(true);
  }

  return (
    <ScreenFade style={styles.root}>
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.topBar}>
              <Pressable
                onPress={handleBack}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel="Back"
                style={({ pressed }) => [
                  styles.backButton,
                  pressed && styles.pressedSoft,
                ]}
              >
                <Ionicons
                  name="arrow-back"
                  size={20}
                  color={colors.onSurface}
                />
              </Pressable>

              <View style={styles.stepPill}>
                <View style={styles.stepDot} />
                <Text style={styles.stepText} numberOfLines={1}>
                  {isNewWorkspace
                    ? 'Step 1 of 1 · Your first space'
                    : 'Space settings'}
                </Text>
              </View>
            </View>

            <View style={styles.hero}>
              <Text style={styles.headline}>
                {isNewWorkspace ? 'Create your first space' : 'Tune your space'}
              </Text>
              <Text style={styles.subtitle}>
                {isNewWorkspace
                  ? 'Choose a private space for yourself or a shared space for your team. You can change the details later.'
                  : 'Adjust the details for this space, or make it a team space when you are ready to share work.'}
              </Text>
            </View>

            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>Who shares this space</Text>
                <Text style={styles.sectionHint}>Switch anytime</Text>
              </View>

              <View
                accessibilityRole="radiogroup"
                accessibilityLabel="Workspace mode"
                style={styles.cardStack}
              >
                {MODES.map((item) => {
                  const active = mode === item.id;
                  return (
                    <Pressable
                      key={item.id}
                      accessibilityRole="radio"
                      aria-checked={active}
                      accessibilityLabel={`${item.title}${
                        item.recommended ? ', recommended' : ''
                      }`}
                      onPress={() => setMode(item.id)}
                      style={({ pressed }) => [
                        styles.card,
                        active && styles.cardSelected,
                        pressed && styles.cardPressed,
                      ]}
                    >
                      <View style={styles.cardMain}>
                        <View
                          style={[
                            styles.modeIcon,
                            active && styles.modeIconActive,
                          ]}
                        >
                          <Ionicons
                            name={active ? item.iconActive : item.icon}
                            size={23}
                            color={
                              active
                                ? colors.onPrimaryContainer
                                : colors.secondary
                            }
                          />
                        </View>

                        <View style={styles.cardBody}>
                          <View style={styles.titleRow}>
                            <Text style={styles.cardTitle}>{item.title}</Text>
                            {item.recommended ? (
                              <View style={styles.recommended}>
                                <Text style={styles.recommendedText}>
                                  Recommended
                                </Text>
                              </View>
                            ) : null}
                          </View>
                          <Text style={styles.cardDesc}>
                            {item.description}
                          </Text>

                        </View>
                      </View>

                      <View
                        style={[styles.radio, active && styles.radioActive]}
                      >
                        {active ? (
                          <Ionicons
                            name="checkmark"
                            size={14}
                            color={colors.white}
                          />
                        ) : null}
                      </View>
                    </Pressable>
                  );
                })}
              </View>

              {mode === 'team' ? (
                <Pressable
                  onPress={() => router.push('/workspace-invites')}
                  accessibilityRole="button"
                  accessibilityLabel="Invite teammates"
                  style={({ pressed }) => [
                    styles.inviteRow,
                    pressed && styles.pressedSoft,
                  ]}
                >
                  <View style={styles.inviteRowLeft}>
                    <View style={styles.inviteIcon}>
                      <Ionicons
                        name="person-add-outline"
                        size={16}
                        color={colors.primary}
                      />
                    </View>
                    <Text style={styles.inviteLabel}>Invite teammates</Text>
                  </View>
                  <View style={styles.inviteCountPill}>
                    <Text style={styles.inviteCountText}>
                      {workspace.mode === 'team' ? 'Manage' : 'Save as team'}
                    </Text>
                  </View>
                </Pressable>
              ) : null}
            </View>

            <View style={styles.section}>
              <Text style={[styles.sectionTitle, styles.sectionTitleSpaced]}>
                Workspace Identity
              </Text>

              <View
                style={[styles.nameField, nameError && styles.nameFieldError]}
              >
                <View style={styles.nameIcon}>
                  <Ionicons
                    name="create-outline"
                    size={17}
                    color={colors.secondary}
                  />
                </View>
                <TextInput
                  value={name}
                  onChangeText={(value) => {
                    setName(value);
                    if (nameError) setNameError('');
                  }}
                  placeholder="e.g. Personal"
                  placeholderTextColor="rgba(95,94,97,0.5)"
                  autoCapitalize="words"
                  returnKeyType="done"
                  accessibilityLabel="Workspace name"
                  style={styles.nameInput}
                />
                {name ? (
                  <Pressable
                    onPress={() => {
                      setName('');
                      setNameError('');
                    }}
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel="Clear workspace name"
                    style={({ pressed }) => [
                      styles.clearButton,
                      pressed && styles.pressedSoft,
                    ]}
                  >
                    <Ionicons
                      name="close"
                      size={14}
                      color={colors.secondary}
                    />
                  </Pressable>
                ) : null}
              </View>
              {nameError ? (
                <Text style={styles.nameError}>{nameError}</Text>
              ) : null}

              <View style={styles.accentCard}>
                <View style={styles.accentCopy}>
                  <Text style={styles.accentTitle}>Workspace Accent</Text>
                  <Text style={styles.accentSub}>
                    {'Theme badges & icons'}
                  </Text>
                </View>
                <View
                  accessibilityRole="radiogroup"
                  accessibilityLabel="Workspace accent"
                  style={styles.swatches}
                >
                  {ACCENTS.map((item) => {
                    const active = accent === item.id;
                    return (
                      <Pressable
                        key={item.id}
                        onPress={() => setAccent(item.id)}
                        accessibilityRole="radio"
                        accessibilityLabel={`${item.label} accent`}
                        aria-checked={active}
                        style={({ pressed }) => [
                          styles.swatch,
                          { backgroundColor: item.color },
                          active && styles.swatchActive,
                          pressed && styles.pressedSoft,
                        ]}
                      >
                        {active ? (
                          <Ionicons
                            name="checkmark"
                            size={14}
                            color={colors.white}
                          />
                        ) : null}
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            </View>

            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <View style={styles.sectionHeaderCopy}>
                  <Text style={styles.sectionTitle}>Default Focus Rhythm</Text>
                  <Text style={styles.sectionSub}>
                    Scientific intervals to minimize burnout
                  </Text>
                </View>
                <View style={styles.sectionIcon}>
                  <Ionicons
                    name="timer-outline"
                    size={17}
                    color={colors.secondary}
                  />
                </View>
              </View>

              <View
                accessibilityRole="radiogroup"
                accessibilityLabel="Focus rhythm"
                style={styles.segment}
              >
                {CADENCES.map((item) => {
                  const active = cadence === item.id;
                  return (
                    <Pressable
                      key={item.id}
                      onPress={() => setCadence(item.id)}
                      accessibilityRole="radio"
                      aria-checked={active}
                      style={({ pressed }) => [
                        styles.segmentItem,
                        active && styles.segmentItemActive,
                        pressed && styles.pressedSoft,
                      ]}
                    >
                      <Text
                        style={[
                          styles.segmentLabel,
                          active && styles.segmentLabelActive,
                        ]}
                      >
                        {item.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <View style={styles.breakCard}>
                <View style={styles.breakLeft}>
                  <View style={styles.breakIcon}>
                    <Ionicons
                      name="cafe-outline"
                      size={18}
                      color={colors.onTertiaryFixed}
                    />
                  </View>
                  <View style={styles.breakCopy}>
                    <Text style={styles.breakTitle}>
                      {activeCadence.breakLabel}
                    </Text>
                    <Text style={styles.breakSub}>
                      Calculated automatically after 4 cycles
                    </Text>
                  </View>
                </View>
                <Ionicons
                  name="sparkles"
                  size={18}
                  color={colors.primary}
                />
              </View>
            </View>

            <View style={styles.section}>
              <View style={styles.beaconCard}>
                <View style={styles.beaconLeft}>
                  <View style={styles.beaconIcon}>
                    <Ionicons
                      name="radio-outline"
                      size={20}
                      color={colors.onPrimaryFixed}
                    />
                  </View>
                  <View style={styles.beaconCopy}>
                    <Text style={styles.beaconTitle}>Team Focus Beacon</Text>
                    <Text style={styles.beaconDesc}>
                      Share active focus sessions with teammates without audio
                      or video distractions.
                    </Text>
                  </View>
                </View>

                <Pressable
                  onPress={() => setBeacon((value) => !value)}
                  accessibilityRole="switch"
                  accessibilityLabel="Team focus beacon"
                  aria-checked={beacon}
                  style={({ pressed }) => [
                    styles.toggle,
                    beacon && styles.toggleOn,
                    pressed && styles.pressedSoft,
                  ]}
                >
                  <View
                    style={[styles.toggleKnob, beacon && styles.toggleKnobOn]}
                  />
                </Pressable>
              </View>
            </View>

            <View style={styles.actions}>
              <Pressable
                onPress={handleComplete}
                disabled={saving}
                accessibilityRole="button"
                accessibilityLabel="Save workspace settings"
                accessibilityState={{ disabled: saving, busy: saving }}
                style={({ pressed }) => [
                  styles.cta,
                  pressed && styles.ctaPressed,
                ]}
              >
                <Text style={styles.ctaText}>
                  {saving
                    ? 'Saving…'
                    : isNewWorkspace
                      ? 'Create workspace'
                      : 'Save changes'}
                </Text>
                <Ionicons
                  name="arrow-forward"
                  size={19}
                  color={colors.onPrimaryContainer}
                />
              </Pressable>

              {!isNewWorkspace ? (
                <Pressable
                  onPress={() => persist(false)}
                  accessibilityRole="button"
                  style={({ pressed }) => [
                    styles.skip,
                    pressed && styles.pressedSoft,
                  ]}
                >
                  <Text style={styles.skipText}>Maybe later</Text>
                </Pressable>
              ) : null}
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </ScreenFade>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  safe: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  content: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    paddingBottom: spacing.xxl,
  },

  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginBottom: spacing.xl,
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineFaint,
    ...shadows.chip,
  },
  topRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    flexShrink: 1,
    justifyContent: 'flex-end',
  },
  stepPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: 5,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainer,
    flexShrink: 1,
  },
  stepDot: {
    width: 7,
    height: 7,
    borderRadius: radii.pill,
    backgroundColor: colors.primaryContainer,
  },
  stepText: {
    ...type.labelSm,
    color: colors.secondary,
    textTransform: 'uppercase',
    letterSpacing: 0.7,
    flexShrink: 1,
  },
  progress: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  progressSeg: {
    width: 14,
    height: 5,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainerHigh,
  },
  progressSegWide: {
    width: 28,
  },
  progressSegActive: {
    backgroundColor: colors.primaryContainer,
  },

  hero: {
    gap: spacing.sm,
    marginBottom: spacing.xl,
  },
  headline: {
    ...type.headlineMobile,
    color: colors.onSurface,
  },
  subtitle: {
    ...type.bodyLg,
    fontSize: 14,
    lineHeight: 21,
    color: colors.secondary,
  },

  section: {
    marginBottom: spacing.xxl,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  sectionHeaderCopy: {
    flex: 1,
    gap: 2,
  },
  sectionTitle: {
    ...type.labelLg,
    fontSize: 14,
    color: colors.onSurface,
  },
  sectionTitleSpaced: {
    marginBottom: spacing.sm,
  },
  sectionHint: {
    ...type.bodySm,
    color: colors.primary,
  },
  sectionSub: {
    ...type.bodySm,
    color: colors.secondary,
  },
  sectionIcon: {
    width: 32,
    height: 32,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceContainer,
  },

  cardStack: {
    gap: spacing.md,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
    ...shadows.card,
  },
  cardSelected: {
    backgroundColor: colors.amberSoft,
    borderColor: 'rgba(245,158,11,0.35)',
  },
  cardPressed: {
    opacity: 0.92,
  },
  cardMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  modeIcon: {
    width: 44,
    height: 44,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceContainer,
    flexShrink: 0,
  },
  modeIconActive: {
    backgroundColor: colors.primaryContainer,
  },
  cardBody: {
    flex: 1,
    gap: 2,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  cardTitle: {
    ...type.headlineSm,
    color: colors.onSurface,
  },
  recommended: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radii.pill,
    backgroundColor: colors.primaryContainer,
  },
  recommendedText: {
    ...type.labelSm,
    color: colors.white,
    letterSpacing: 0.6,
  },
  cardDesc: {
    ...type.bodySm,
    color: colors.secondary,
    marginTop: 2,
    lineHeight: 17,
  },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  stack: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  member: {
    width: 26,
    height: 26,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
  },
  memberOverlap: {
    marginLeft: -8,
  },
  memberExtra: {
    backgroundColor: colors.surfaceContainerHighest,
  },
  memberText: {
    ...type.labelSm,
    fontSize: 10,
    letterSpacing: 0,
  },
  memberLabel: {
    ...type.bodySm,
    color: colors.secondary,
  },
  radio: {
    width: 24,
    height: 24,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceContainer,
    marginTop: 2,
    flexShrink: 0,
  },
  radioActive: {
    backgroundColor: colors.primaryContainer,
  },

  inviteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginTop: spacing.md,
    paddingVertical: spacing.sm,
    paddingLeft: spacing.sm,
    paddingRight: spacing.md,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
    ...shadows.chip,
  },
  inviteRowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  inviteIcon: {
    width: 28,
    height: 28,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.amberSoft,
  },
  inviteLabel: {
    ...type.labelMd,
    fontSize: 12,
    color: colors.onSurface,
  },
  inviteCountPill: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainer,
  },
  inviteCountText: {
    ...type.labelSm,
    color: colors.secondary,
  },
  inviteInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  inviteInput: {
    flex: 1,
    height: 46,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.lg,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineFaint,
    ...type.bodyMd,
    color: colors.onSurface,
  },
  inviteAdd: {
    width: 46,
    height: 46,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primaryContainer,
    ...shadows.chip,
  },
  inviteAddDisabled: {
    opacity: 0.45,
  },

  nameField: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    height: 56,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineFaint,
    ...shadows.card,
  },
  nameFieldError: {
    borderColor: '#ba1a1a',
  },
  nameIcon: {
    width: 32,
    height: 32,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceContainer,
    flexShrink: 0,
  },
  nameInput: {
    flex: 1,
    ...type.headlineSm,
    color: colors.onSurface,
    paddingVertical: 0,
  },
  clearButton: {
    width: 28,
    height: 28,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceContainerHigh,
    flexShrink: 0,
  },
  nameError: {
    ...type.bodySm,
    color: '#ba1a1a',
    marginTop: spacing.xs,
    marginLeft: spacing.md,
  },

  accentCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    rowGap: spacing.sm,
    gap: spacing.md,
    marginTop: spacing.md,
    padding: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceContainerLow,
  },
  accentCopy: {
    gap: 1,
  },
  accentTitle: {
    ...type.labelLg,
    fontSize: 13,
    color: colors.onSurface,
  },
  accentSub: {
    ...type.bodySm,
    color: colors.secondary,
  },
  swatches: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  swatch: {
    width: 27,
    height: 27,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatchActive: {
    borderWidth: 2,
    borderColor: colors.white,
    ...shadows.chip,
  },

  segment: {
    flexDirection: 'row',
    gap: spacing.xs,
    padding: spacing.xs,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainerHigh,
    marginBottom: spacing.md,
  },
  segmentItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: radii.pill,
  },
  segmentItemActive: {
    backgroundColor: colors.inverseSurface,
    ...shadows.chip,
  },
  segmentLabel: {
    ...type.labelMd,
    fontSize: 12,
    color: colors.secondary,
  },
  segmentLabelActive: {
    color: colors.inverseOnSurface,
  },

  breakCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
    ...shadows.card,
  },
  breakLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  breakIcon: {
    width: 34,
    height: 34,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.tertiaryFixed,
    flexShrink: 0,
  },
  breakCopy: {
    flex: 1,
    gap: 2,
  },
  breakTitle: {
    ...type.labelMd,
    fontSize: 13,
    color: colors.onSurface,
  },
  breakSub: {
    ...type.bodySm,
    color: colors.secondary,
  },

  beaconCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
    ...shadows.card,
  },
  beaconLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  beaconIcon: {
    width: 40,
    height: 40,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primaryFixed,
    flexShrink: 0,
  },
  beaconCopy: {
    flex: 1,
    gap: 2,
  },
  beaconTitle: {
    ...type.headlineSm,
    fontSize: 16,
    color: colors.onSurface,
  },
  beaconDesc: {
    ...type.bodySm,
    color: colors.secondary,
    lineHeight: 17,
  },
  toggle: {
    width: 48,
    height: 28,
    borderRadius: radii.pill,
    padding: 4,
    justifyContent: 'center',
    backgroundColor: colors.surfaceContainerHigh,
    flexShrink: 0,
  },
  toggleOn: {
    backgroundColor: colors.primaryContainer,
  },
  toggleKnob: {
    width: 20,
    height: 20,
    borderRadius: radii.pill,
    backgroundColor: colors.white,
    ...shadows.chip,
  },
  toggleKnobOn: {
    transform: [{ translateX: 20 }],
  },

  actions: {
    gap: spacing.md,
    paddingBottom: spacing.md,
  },
  cta: {
    height: 56,
    borderRadius: radii.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: colors.primaryContainer,
    ...shadows.accent,
  },
  ctaText: {
    ...type.headlineSm,
    color: colors.onPrimaryContainer,
  },
  ctaPressed: {
    opacity: 0.92,
    transform: [{ scale: 0.985 }],
  },
  skip: {
    alignItems: 'center',
    paddingVertical: spacing.sm,
  },
  skipText: {
    ...type.labelMd,
    fontSize: 13,
    color: colors.secondary,
  },
  pressedSoft: {
    opacity: 0.65,
  },
});
