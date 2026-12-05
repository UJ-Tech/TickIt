import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Button } from '../components/ui';
import { colors, radius, spacing, typography } from '../theme';

const ACCENT_COLORS = [
  colors.primary, // Amber
  '#F87171',      // Coral
  '#22C55E',      // Emerald
  '#C084FC',      // Purple
  '#38BDF8',      // Sky Blue
];

const RHYTHMS = [
  {
    id: '25m',
    label: '25m Classic',
    breakSummary: '5m Short Break • 15m Long Break',
  },
  {
    id: '45m',
    label: '45m Deep',
    breakSummary: '10m Short Break • 20m Long Break',
  },
  {
    id: '50m',
    label: '50m Flow',
    breakSummary: '10m Short Break • 25m Long Break',
  },
];

export default function WorkspaceSetupScreen() {
  const router = useRouter();

  const [mode, setMode] = useState('solo');
  const [workspaceName, setWorkspaceName] = useState('Acme Design Studio');
  const [accentColor, setAccentColor] = useState(ACCENT_COLORS[0]);
  const [rhythm, setRhythm] = useState('45m');
  const [focusBeacon, setFocusBeacon] = useState(true);
  const [nameError, setNameError] = useState('');

  const activeRhythm = RHYTHMS.find((item) => item.id === rhythm) || RHYTHMS[1];

  function handleBack() {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/sign-up');
    }
  }

  function handleComplete() {
    if (!workspaceName.trim()) {
      setNameError('Please enter a workspace name.');
      return;
    }

    setNameError('');
    router.push('/today');
  }

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Header */}
          <View style={styles.header}>
            <Pressable
              onPress={handleBack}
              hitSlop={10}
              accessibilityLabel="Back"
              style={styles.backButton}
            >
              <Ionicons name="arrow-back" size={22} color={colors.text} />
            </Pressable>

            <Text style={styles.headerTitle}>Workspace Setup</Text>

            <View style={styles.headerSpacer} />
          </View>

          {/* Step Indicator */}
          <View style={styles.stepRow}>
            <View style={styles.stepPill}>
              <View style={styles.stepDot} />
              <Text style={styles.stepText}>STEP 2 OF 3 • WORKSPACE</Text>
            </View>

            <View style={styles.progressBars}>
              <View style={[styles.progressBar, styles.progressShort, styles.progressActive]} />
              <View style={[styles.progressBar, styles.progressLong, styles.progressActive]} />
              <View style={[styles.progressBar, styles.progressShort]} />
            </View>
          </View>

          {/* Intro */}
          <View style={styles.hero}>
            <Text style={styles.headline}>Set up your focus space</Text>
            <Text style={styles.subtitle}>
              Customize Tickit to match how you think, plan, and collaborate with your circle.
            </Text>
          </View>

          {/* 1. Workspace Mode */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Workspace Mode</Text>
              <Text style={styles.sectionHint}>Switch anytime</Text>
            </View>

            {/* Solo Flow Card */}
            <Pressable
              onPress={() => setMode('solo')}
              style={[
                styles.modeCard,
                mode === 'solo' && styles.modeCardSelected,
              ]}
            >
              <View style={styles.modeIconLight}>
                <Ionicons name="person-circle-outline" size={24} color={colors.text} />
              </View>

              <View style={styles.modeBody}>
                <View style={styles.modeTopRow}>
                  <Text style={styles.modeTitle}>Solo Flow</Text>
                  <View
                    style={[
                      styles.radioCircle,
                      mode === 'solo' && styles.radioCircleSelected,
                    ]}
                  >
                    {mode === 'solo' ? (
                      <Ionicons name="checkmark" size={14} color={colors.card} />
                    ) : null}
                  </View>
                </View>
                <Text style={styles.modeDesc}>
                  Personal productivity, daily Pomodoros, and private habit streaks.
                </Text>
              </View>
            </Pressable>

            {/* Team Studio Card */}
            <Pressable
              onPress={() => setMode('team')}
              style={[
                styles.modeCard,
                mode === 'team' && styles.modeCardSelected,
              ]}
            >
              <View style={styles.modeIconAmber}>
                <Ionicons name="people" size={22} color={colors.dark} />
              </View>

              <View style={styles.modeBody}>
                <View style={styles.modeTopRow}>
                  <View style={styles.titleWithBadge}>
                    <Text style={styles.modeTitle}>Team Studio</Text>
                    <View style={styles.recommendedBadge}>
                      <Text style={styles.recommendedText}>Recommended</Text>
                    </View>
                  </View>

                  <View
                    style={[
                      styles.radioCircle,
                      mode === 'team' && styles.radioCircleSelected,
                    ]}
                  >
                    {mode === 'team' ? (
                      <Ionicons name="checkmark" size={14} color={colors.card} />
                    ) : null}
                  </View>
                </View>

                <Text style={styles.modeDesc}>
                  Cross-functional boards, live teammate focus presence, &amp; milestone reports.
                </Text>

                <View style={styles.inviteRow}>
                  <View style={styles.miniAvatars}>
                    <View style={[styles.miniAvatar, { backgroundColor: '#FED7AA' }]}>
                      <Text style={styles.miniAvatarText}>M</Text>
                    </View>
                    <View
                      style={[
                        styles.miniAvatar,
                        styles.miniAvatarOverlap,
                        { backgroundColor: '#6EE7B7' },
                      ]}
                    >
                      <Text style={styles.miniAvatarText}>E</Text>
                    </View>
                    <View
                      style={[
                        styles.miniAvatar,
                        styles.miniAvatarOverlap,
                        { backgroundColor: colors.sand },
                      ]}
                    >
                      <Text style={styles.miniAvatarText}>+3</Text>
                    </View>
                  </View>
                  <Text style={styles.inviteText}>Invites ready</Text>
                </View>
              </View>
            </Pressable>
          </View>

          {/* 2. Workspace Identity */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Workspace Identity</Text>

            <View style={[styles.identityInputBox, nameError && styles.inputError]}>
              <View style={styles.inputIconCircle}>
                <Ionicons name="create-outline" size={18} color={colors.textMuted} />
              </View>
              <TextInput
                style={styles.identityInput}
                value={workspaceName}
                placeholder="Acme Design Studio"
                placeholderTextColor={colors.textLight}
                onChangeText={(text) => {
                  setWorkspaceName(text);
                  if (nameError) setNameError('');
                }}
              />
              {workspaceName.length > 0 ? (
                <Pressable
                  onPress={() => setWorkspaceName('')}
                  hitSlop={8}
                  accessibilityLabel="Clear workspace name"
                  style={styles.clearButton}
                >
                  <Ionicons name="close" size={14} color={colors.textMuted} />
                </Pressable>
              ) : null}
            </View>
            {nameError ? <Text style={styles.errorText}>{nameError}</Text> : null}

            {/* Workspace Accent Card */}
            <View style={styles.accentCard}>
              <View style={styles.accentLabelWrap}>
                <Text style={styles.accentTitle}>Workspace Accent</Text>
                <Text style={styles.accentSubtitle}>Theme badges &amp; icons</Text>
              </View>

              <View style={styles.colorRow}>
                {ACCENT_COLORS.map((hex) => {
                  const selected = accentColor === hex;
                  return (
                    <Pressable
                      key={hex}
                      onPress={() => setAccentColor(hex)}
                      accessibilityLabel={`Select accent color ${hex}`}
                      style={[styles.colorDot, { backgroundColor: hex }]}
                    >
                      {selected ? (
                        <Ionicons name="checkmark" size={14} color={colors.card} />
                      ) : null}
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </View>

          {/* 3. Default Focus Rhythm */}
          <View style={styles.section}>
            <View style={styles.rhythmHeader}>
              <View style={styles.flex}>
                <Text style={styles.sectionTitle}>Default Focus Rhythm</Text>
                <Text style={styles.sectionSub}>Scientific intervals to minimize burnout</Text>
              </View>
              <View style={styles.timerBadge}>
                <Ionicons name="timer-outline" size={18} color={colors.textMuted} />
              </View>
            </View>

            {/* Segmented Control */}
            <View style={styles.segmentedTrack}>
              {RHYTHMS.map((item) => {
                const selected = rhythm === item.id;
                return (
                  <Pressable
                    key={item.id}
                    onPress={() => setRhythm(item.id)}
                    style={[
                      styles.segmentItem,
                      selected && styles.segmentItemSelected,
                    ]}
                  >
                    <Text
                      style={[
                        styles.segmentText,
                        selected && styles.segmentTextSelected,
                      ]}
                    >
                      {item.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Auto Break Summary Card */}
            <View style={styles.breakCard}>
              <View style={styles.breakIconCircle}>
                <Ionicons name="cafe-outline" size={18} color={colors.dark} />
              </View>
              <View style={styles.flex}>
                <Text style={styles.breakTitle}>{activeRhythm.breakSummary}</Text>
                <Text style={styles.breakSubtitle}>
                  Calculated automatically after 4 cycles
                </Text>
              </View>
              <Ionicons name="sparkles-outline" size={18} color={colors.primaryDark} />
            </View>
          </View>

          {/* 4. Team Focus Beacon */}
          <View style={styles.beaconCard}>
            <View style={styles.beaconIconCircle}>
              <Ionicons name="radio-outline" size={20} color={colors.dark} />
            </View>
            <View style={styles.beaconText}>
              <Text style={styles.beaconTitle}>Team Focus Beacon</Text>
              <Text style={styles.beaconSubtitle}>
                Share active focus sessions with teammates without audio or video distractions.
              </Text>
            </View>
            <Switch
              value={focusBeacon}
              onValueChange={setFocusBeacon}
              trackColor={{ false: colors.border, true: colors.primary }}
              thumbColor={colors.card}
            />
          </View>

          {/* 5. Actions */}
          <View style={styles.actions}>
            <Button
              label="Complete Setup & Enter"
              variant="primary"
              rightIcon={<Ionicons name="arrow-forward" size={18} color={colors.dark} />}
              onPress={handleComplete}
              style={styles.submitButton}
            />

            <Pressable
              onPress={() => router.push('/today')}
              hitSlop={10}
              style={styles.skipButton}
            >
              <Text style={styles.skipText}>I&apos;ll configure this later</Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  flex: {
    flex: 1,
  },
  container: {
    paddingHorizontal: spacing.screen,
    paddingTop: spacing.md,
    paddingBottom: spacing.xl,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  backButton: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    ...typography.headlineSm,
    color: colors.text,
  },
  headerSpacer: {
    width: 36,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  stepPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.cardTinted,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.full,
  },
  stepDot: {
    width: 7,
    height: 7,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
  },
  stepText: {
    ...typography.labelSm,
    color: colors.textMuted,
    letterSpacing: 0.4,
  },
  progressBars: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  progressBar: {
    height: 5,
    borderRadius: radius.full,
    backgroundColor: colors.border,
  },
  progressShort: {
    width: 14,
  },
  progressLong: {
    width: 28,
  },
  progressActive: {
    backgroundColor: colors.primary,
  },
  hero: {
    marginBottom: spacing.lg,
    gap: spacing.xs + 2,
  },
  headline: {
    ...typography.headlineLg,
    color: colors.text,
  },
  subtitle: {
    ...typography.bodyMd,
    color: colors.textMuted,
  },
  section: {
    marginBottom: spacing.lg,
    gap: spacing.sm + 4,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    ...typography.labelLg,
    color: colors.text,
  },
  sectionHint: {
    ...typography.labelMd,
    color: colors.primaryDark,
  },
  sectionSub: {
    ...typography.bodySm,
    color: colors.textMuted,
    marginTop: 2,
  },
  modeCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderColor: colors.border,
    padding: spacing.md,
  },
  modeCardSelected: {
    backgroundColor: '#FEF6EE',
    borderColor: colors.primaryLight,
  },
  modeIconLight: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.cardTinted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeIconAmber: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeBody: {
    flex: 1,
    gap: 4,
  },
  modeTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  titleWithBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  modeTitle: {
    ...typography.headlineSm,
    color: colors.text,
  },
  recommendedBadge: {
    backgroundColor: colors.primary,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radius.full,
  },
  recommendedText: {
    ...typography.labelSm,
    color: colors.card,
  },
  radioCircle: {
    width: 24,
    height: 24,
    borderRadius: radius.full,
    backgroundColor: colors.cardTinted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioCircleSelected: {
    backgroundColor: colors.primary,
  },
  modeDesc: {
    ...typography.bodySm,
    color: colors.textMuted,
    lineHeight: 18,
  },
  inviteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  miniAvatars: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  miniAvatar: {
    width: 24,
    height: 24,
    borderRadius: radius.full,
    borderWidth: 1.5,
    borderColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniAvatarOverlap: {
    marginLeft: -7,
  },
  miniAvatarText: {
    ...typography.labelSm,
    color: colors.text,
  },
  inviteText: {
    ...typography.bodySm,
    color: colors.textMuted,
  },
  identityInputBox: {
    height: 56,
    borderRadius: radius.full,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.sm + 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  inputError: {
    borderColor: colors.error,
  },
  inputIconCircle: {
    width: 34,
    height: 34,
    borderRadius: radius.full,
    backgroundColor: colors.cardTinted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  identityInput: {
    flex: 1,
    ...typography.bodyLg,
    color: colors.text,
  },
  clearButton: {
    width: 26,
    height: 26,
    borderRadius: radius.full,
    backgroundColor: colors.cardTinted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorText: {
    ...typography.bodySm,
    color: colors.error,
    paddingHorizontal: spacing.sm,
    marginTop: -6,
  },
  accentCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    backgroundColor: colors.cardTinted,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 4,
  },
  accentLabelWrap: {
    flex: 1,
    gap: 2,
  },
  accentTitle: {
    ...typography.labelMd,
    color: colors.text,
  },
  accentSubtitle: {
    ...typography.bodySm,
    color: colors.textMuted,
  },
  colorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  colorDot: {
    width: 26,
    height: 26,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rhythmHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  timerBadge: {
    width: 36,
    height: 36,
    borderRadius: radius.full,
    backgroundColor: colors.cardTinted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentedTrack: {
    flexDirection: 'row',
    backgroundColor: colors.cardTinted,
    borderRadius: radius.full,
    padding: 4,
  },
  segmentItem: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentItemSelected: {
    backgroundColor: colors.dark,
  },
  segmentText: {
    ...typography.labelMd,
    color: colors.textMuted,
  },
  segmentTextSelected: {
    color: colors.textOnDark,
  },
  breakCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 4,
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
  },
  breakIconCircle: {
    width: 36,
    height: 36,
    borderRadius: radius.full,
    backgroundColor: colors.successLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  breakTitle: {
    ...typography.labelMd,
    color: colors.text,
  },
  breakSubtitle: {
    ...typography.bodySm,
    color: colors.textMuted,
  },
  beaconCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 4,
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    marginBottom: spacing.lg,
  },
  beaconIconCircle: {
    width: 40,
    height: 40,
    borderRadius: radius.full,
    backgroundColor: '#FED7AA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  beaconText: {
    flex: 1,
    gap: 2,
  },
  beaconTitle: {
    ...typography.labelLg,
    color: colors.text,
  },
  beaconSubtitle: {
    ...typography.bodySm,
    color: colors.textMuted,
    lineHeight: 17,
  },
  actions: {
    gap: spacing.md,
    alignItems: 'center',
  },
  submitButton: {
    width: '100%',
  },
  skipButton: {
    paddingVertical: spacing.xs,
  },
  skipText: {
    ...typography.labelMd,
    color: colors.textMuted,
  },
});