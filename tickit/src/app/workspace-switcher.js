import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CheckGlyph, ChevronGlyph, ScreenFade, SyncPill } from '../components/warm';
import { hydrateTasks } from '../store/tasks';
import {
  createWorkspace,
  retryWorkspaceSync,
  selectWorkspace,
  useWorkspace,
} from '../store/workspace';
import { colors, radii, shadows, spacing, type } from '../theme/tokens';

const MODES = [
  { key: 'solo', label: 'Personal' },
  { key: 'team', label: 'Team' },
];

const modeLabel = (mode) => (mode === 'solo' ? 'Personal space' : 'Team space');

export default function WorkspaceSwitcherScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const workspace = useWorkspace();

  const [name, setName] = useState('');
  const [mode, setMode] = useState('solo');
  const [creating, setCreating] = useState(false);

  const close = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/today');
  };

  const choose = async (item) => {
    if (item.id === workspace.id) {
      close();
      return;
    }

    selectWorkspace(item.id);
    await hydrateTasks({ force: true });
    close();
  };

  const create = async () => {
    const trimmed = name.trim();
    if (!trimmed || creating) return;

    setCreating(true);
    const snapshot = await createWorkspace({ name: trimmed, mode });

    if (snapshot.error) {
      setCreating(false);
      return;
    }

    setName('');
    setCreating(false);
    await hydrateTasks({ force: true });
    router.replace('/today');
  };

  const canCreate = name.trim().length > 0 && !creating;

  return (
    <ScreenFade style={styles.root}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[
            styles.content,
            {
              paddingTop: insets.top + 14,
              paddingBottom: insets.bottom + spacing.xxl,
            },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.header}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close workspace switcher"
              onPress={close}
              style={({ pressed }) => [
                styles.closeBtn,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.closeGlyph}>✕</Text>
            </Pressable>

            <View style={styles.headerCopy}>
              <Text style={styles.headerTitle}>Workspaces</Text>
              <Text style={styles.headerSub}>
                Your personal space comes first — add a team only to share
              </Text>
            </View>

            <SyncPill
              state={workspace.syncState}
              onRetry={retryWorkspaceSync}
            />
          </View>

          <View style={styles.list}>
            {workspace.workspaces.length === 0 ? (
              <View style={styles.empty}>
                <Text style={styles.emptyTitle}>No spaces yet</Text>
                <Text style={styles.emptySub}>
                  Your personal space is created automatically once you are
                  online. You can also make one below.
                </Text>
              </View>
            ) : (
              workspace.workspaces.map((item) => {
                const active = item.id === workspace.id;

                return (
                  <Pressable
                    key={item.id}
                    accessibilityRole="button"
                    accessibilityLabel={`Switch to ${item.name}`}
                    accessibilityState={{ selected: active }}
                    onPress={() => choose(item)}
                    style={({ pressed }) => [
                      styles.row,
                      active && styles.rowActive,
                      pressed && styles.pressed,
                    ]}
                  >
                    <View
                      style={[
                        styles.rowAvatar,
                        active && styles.rowAvatarActive,
                      ]}
                    >
                      <Text style={styles.rowInitial}>
                        {item.name.charAt(0).toUpperCase()}
                      </Text>
                    </View>

                    <View style={styles.rowCopy}>
                      <Text style={styles.rowTitle} numberOfLines={1}>
                        {item.name}
                      </Text>
                      <Text style={styles.rowMeta} numberOfLines={1}>
                        {modeLabel(item.mode)}
                      </Text>
                    </View>

                    {active ? (
                      <View style={styles.activePill}>
                        <CheckGlyph color={colors.tertiary} size={11} />
                        <Text style={styles.activePillText}>Active</Text>
                      </View>
                    ) : (
                      <ChevronGlyph
                        direction="right"
                        color={colors.secondary}
                        size={13}
                      />
                    )}
                  </Pressable>
                );
              })
            )}
          </View>

          <View style={styles.createCard}>
            <Text style={styles.createLabel}>NEW WORKSPACE</Text>

            <TextInput
              accessibilityLabel="New workspace name"
              value={name}
              onChangeText={setName}
              placeholder="e.g. Client Ops"
              placeholderTextColor={colors.secondary}
              autoCapitalize="words"
              returnKeyType="done"
              onSubmitEditing={create}
              style={styles.input}
            />

            <View style={styles.modeRow}>
              {MODES.map((option) => {
                const active = option.key === mode;

                return (
                  <Pressable
                    key={option.key}
                    accessibilityRole="button"
                    accessibilityLabel={`${option.label} space`}
                    accessibilityState={{ selected: active }}
                    onPress={() => setMode(option.key)}
                    style={({ pressed }) => [
                      styles.modeChip,
                      active && styles.modeChipActive,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text
                      style={[
                        styles.modeText,
                        active && styles.modeTextActive,
                      ]}
                    >
                      {option.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {workspace.error ? (
              <Text style={styles.error}>{workspace.error}</Text>
            ) : null}

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Create workspace"
              accessibilityState={{ disabled: !canCreate, busy: creating }}
              disabled={!canCreate}
              onPress={create}
              style={({ pressed }) => [
                styles.createBtn,
                !canCreate && styles.createBtnDisabled,
                pressed && canCreate && styles.btnPressed,
              ]}
            >
              {creating ? (
                <ActivityIndicator
                  size="small"
                  color={colors.onPrimaryFixed}
                />
              ) : (
                <Text style={styles.createText}>Create workspace</Text>
              )}
            </Pressable>
          </View>

          <View style={styles.links}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Open space settings"
              onPress={() => router.push('/workspace-setup')}
              style={({ pressed }) => [styles.setupLink, pressed && styles.pressed]}
            >
              <Text style={styles.setupText}>
                Space settings — name, mode, accent, focus rhythm
              </Text>
              <ChevronGlyph direction="right" color={colors.primary} size={12} />
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Invite people to this space"
              onPress={() => router.push('/workspace-invites')}
              style={({ pressed }) => [styles.setupLink, pressed && styles.pressed]}
            >
              <Text style={styles.setupText}>Invite people to this space</Text>
              <ChevronGlyph direction="right" color={colors.primary} size={12} />
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Join a workspace with an invite code"
              onPress={() => router.push('/join-workspace')}
              style={({ pressed }) => [styles.setupLink, pressed && styles.pressed]}
            >
              <Text style={styles.setupText}>
                Have an invite code? Join a workspace
              </Text>
              <ChevronGlyph direction="right" color={colors.primary} size={12} />
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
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
  scroll: {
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
  headerTitle: {
    ...type.headlineSm,
    fontSize: 18,
  },
  headerSub: {
    ...type.bodySm,
    fontSize: 10.5,
    marginTop: 1,
  },
  closeBtn: {
    width: 38,
    height: 38,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineFaint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeGlyph: {
    fontSize: 13,
    color: colors.onSurface,
  },
  list: {
    gap: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radii.xl,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
    ...shadows.chip,
  },
  rowActive: {
    borderColor: 'rgba(245,158,11,0.45)',
    backgroundColor: colors.amberSoft,
  },
  rowAvatar: {
    width: 38,
    height: 38,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowAvatarActive: {
    backgroundColor: colors.primaryContainer,
  },
  rowInitial: {
    ...type.headlineSm,
    fontSize: 15,
    color: colors.onSurface,
  },
  rowCopy: {
    flex: 1,
    minWidth: 0,
  },
  rowTitle: {
    ...type.labelLg,
    fontSize: 13,
  },
  rowMeta: {
    ...type.bodySm,
    fontSize: 10,
    marginTop: 1,
  },
  activePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(48,200,143,0.22)',
  },
  activePillText: {
    ...type.labelSm,
    fontSize: 8.5,
    color: colors.tertiary,
    textTransform: 'uppercase',
  },
  empty: {
    alignItems: 'center',
    padding: spacing.xl,
    borderRadius: radii.xl,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
    gap: 4,
  },
  emptyTitle: {
    ...type.labelLg,
    fontSize: 13,
  },
  emptySub: {
    ...type.bodySm,
    fontSize: 10.5,
    textAlign: 'center',
  },
  createCard: {
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radii.xl,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
    ...shadows.card,
  },
  createLabel: {
    ...type.labelSm,
    fontSize: 9,
    letterSpacing: 0.8,
    color: colors.secondary,
  },
  input: {
    ...type.labelMd,
    fontSize: 13,
    color: colors.onSurface,
    paddingHorizontal: spacing.lg,
    paddingVertical: 13,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainerLow,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
  },
  modeRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  modeChip: {
    paddingHorizontal: spacing.lg,
    paddingVertical: 9,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainerLow,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
  },
  modeChipActive: {
    backgroundColor: colors.inverseSurface,
    borderColor: colors.inverseSurface,
  },
  modeText: {
    ...type.labelMd,
    fontSize: 11,
    color: colors.onSurface,
  },
  modeTextActive: {
    color: colors.white,
  },
  error: {
    ...type.bodySm,
    fontSize: 10.5,
    color: '#ba1a1a',
  },
  createBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 46,
    borderRadius: radii.pill,
    backgroundColor: colors.primaryContainer,
    ...shadows.accent,
  },
  createBtnDisabled: {
    backgroundColor: colors.surfaceContainerHigh,
    shadowOpacity: 0,
    elevation: 0,
  },
  createText: {
    ...type.labelLg,
    fontSize: 12.5,
    color: colors.onPrimaryFixed,
  },
  links: {
    gap: 2,
  },
  setupLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: spacing.sm,
  },
  setupText: {
    ...type.labelMd,
    fontSize: 11,
    color: colors.primary,
  },
  pressed: {
    opacity: 0.7,
  },
  btnPressed: {
    transform: [{ scale: 0.98 }],
  },
});
