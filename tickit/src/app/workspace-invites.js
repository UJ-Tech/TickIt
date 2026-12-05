import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { createWorkspaceInvite, fetchWorkspaceInvites } from '../api/client';
import { ScreenFade } from '../components/warm';
import { useWorkspace } from '../store/workspace';
import { colors, radii, shadows, spacing, type } from '../theme/tokens';

const ROLES = [
  { key: 'member', label: 'Member' },
  { key: 'admin', label: 'Admin' },
];

function formatExpiry(value) {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString();
}

/**
 * Invite people to the active workspace. Only team workspaces can be shared;
 * personal spaces stay private by database policy.
 */
export default function WorkspaceInvitesScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const workspace = useWorkspace();

  const isTeam = workspace.mode === 'team' && Boolean(workspace.id);

  const [email, setEmail] = useState('');
  const [role, setRole] = useState('member');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [listError, setListError] = useState('');
  const [invites, setInvites] = useState([]);
  const [created, setCreated] = useState(null);

  useEffect(() => {
    let active = true;
    if (!isTeam) return undefined;

    fetchWorkspaceInvites(workspace.id)
      .then((data) => {
        if (active) setInvites(data?.invites ?? []);
      })
      .catch((loadError) => {
        if (active) setListError(loadError.message);
      });

    return () => {
      active = false;
    };
  }, [isTeam, workspace.id]);

  function close() {
    if (router.canGoBack()) router.back();
    else router.replace('/today');
  }

  async function createInvite() {
    if (!isTeam || busy || !email.trim()) return;

    setBusy(true);
    setError('');

    try {
      const data = await createWorkspaceInvite(workspace.id, {
        email: email.trim(),
        role,
      });

      setCreated({
        email: email.trim(),
        token: data.inviteToken ?? data.token,
        expiresAt: data.invite?.expires_at,
      });
      setInvites((current) =>
        data.invite ? [data.invite, ...current] : current,
      );
      setEmail('');
    } catch (createError) {
      setError(createError?.message || 'Unable to create the invite.');
    } finally {
      setBusy(false);
    }
  }

  async function shareInvite() {
    if (!created) return;

    try {
      await Share.share({
        message: `Join "${workspace.name}" on Tickit.\n\nOpen Tickit → Join a workspace and enter this code:\n${created.token}`,
      });
    } catch {
      // The share sheet was dismissed.
    }
  }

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
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close"
            onPress={close}
            style={({ pressed }) => [
              styles.closeBtn,
              pressed && styles.pressed,
            ]}
          >
            <Ionicons name="close" size={17} color={colors.onSurface} />
          </Pressable>

          <View style={styles.headerCopy}>
            <Text style={styles.headerTitle}>Invite people</Text>
            <Text style={styles.headerSub}>{workspace.name}</Text>
          </View>
        </View>

        {!workspace.id ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Invites need an account</Text>
            <Text style={styles.cardDesc}>
              You are exploring the demo. Sign in with your own email to create
              and share invites.
            </Text>
          </View>
        ) : workspace.mode !== 'team' ? (
          <View style={styles.card}>
            <View style={styles.cardIcon}>
              <Ionicons name="lock-closed-outline" size={20} color={colors.primary} />
            </View>
            <Text style={styles.cardTitle}>This space is personal</Text>
            <Text style={styles.cardDesc}>
              Personal spaces stay private. Save this space as Team first, then
              you can invite people by email.
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Open space settings"
              onPress={() => router.push('/workspace-setup')}
              style={({ pressed }) => [
                styles.primaryBtn,
                pressed && styles.btnPressed,
              ]}
            >
              <Text style={styles.primaryText}>Open space settings</Text>
            </Pressable>
          </View>
        ) : (
          <>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Invite by email</Text>
              <Text style={styles.cardDesc}>
                The code only works when signed in as the invited email. It
                expires in 7 days.
              </Text>

              <TextInput
                accessibilityLabel="Email to invite"
                value={email}
                onChangeText={(value) => {
                  setEmail(value);
                  if (error) setError('');
                }}
                placeholder="teammate@company.com"
                placeholderTextColor={colors.secondary}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
                returnKeyType="done"
                onSubmitEditing={createInvite}
                style={styles.input}
              />

              <View
                accessibilityRole="radiogroup"
                accessibilityLabel="Invite role"
                style={styles.roleRow}
              >
                {ROLES.map((item) => {
                  const active = role === item.key;
                  return (
                    <Pressable
                      key={item.key}
                      accessibilityRole="radio"
                      aria-checked={active}
                      accessibilityLabel={item.label}
                      onPress={() => setRole(item.key)}
                      style={({ pressed }) => [
                        styles.roleChip,
                        active && styles.roleChipActive,
                        pressed && styles.pressed,
                      ]}
                    >
                      <Text
                        style={[
                          styles.roleText,
                          active && styles.roleTextActive,
                        ]}
                      >
                        {item.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {error ? <Text style={styles.error}>{error}</Text> : null}

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Create invite"
                accessibilityState={{
                  disabled: busy || !email.trim(),
                  busy,
                }}
                disabled={busy || !email.trim()}
                onPress={createInvite}
                style={({ pressed }) => [
                  styles.primaryBtn,
                  (busy || !email.trim()) && styles.btnDisabled,
                  pressed && !busy && styles.btnPressed,
                ]}
              >
                {busy ? (
                  <ActivityIndicator
                    size="small"
                    color={colors.onPrimaryContainer}
                  />
                ) : (
                  <Text style={styles.primaryText}>Create invite</Text>
                )}
              </Pressable>
            </View>

            {created ? (
              <View style={styles.codeCard}>
                <Text style={styles.codeLabel}>
                  Code for {created.email}
                  {created.expiresAt
                    ? ` · expires ${formatExpiry(created.expiresAt)}`
                    : ''}
                </Text>
                <Text selectable style={styles.code}>
                  {created.token}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Share invite code"
                  onPress={shareInvite}
                  style={({ pressed }) => [
                    styles.shareBtn,
                    pressed && styles.pressed,
                  ]}
                >
                  <Ionicons
                    name="share-outline"
                    size={15}
                    color={colors.primary}
                  />
                  <Text style={styles.shareText}>Share code</Text>
                </Pressable>
              </View>
            ) : null}

            <View style={styles.listHeader}>
              <Text style={styles.listTitle}>Pending invites</Text>
              <Text style={styles.listCount}>{invites.length}</Text>
            </View>

            {listError ? (
              <Text style={styles.error}>{listError}</Text>
            ) : invites.length === 0 ? (
              <Text style={styles.empty}>
                No pending invites yet. Create one above and send the code to
                your teammate.
              </Text>
            ) : (
              invites.map((invite) => (
                <View key={invite.id} style={styles.inviteRow}>
                  <View style={styles.inviteIcon}>
                    <Ionicons
                      name="mail-outline"
                      size={15}
                      color={colors.secondary}
                    />
                  </View>
                  <View style={styles.inviteBody}>
                    <Text style={styles.inviteEmail}>{invite.email}</Text>
                    <Text style={styles.inviteMeta}>
                      {invite.role} · expires {formatExpiry(invite.expires_at)}
                    </Text>
                  </View>
                </View>
              ))
            )}
          </>
        )}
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
  headerTitle: {
    ...type.headlineSm,
    fontSize: 18,
  },
  headerSub: {
    ...type.bodySm,
    fontSize: 11,
    marginTop: 2,
    color: colors.secondary,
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
  card: {
    padding: spacing.lg,
    borderRadius: radii.xl,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
    ...shadows.card,
  },
  cardIcon: {
    width: 38,
    height: 38,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.amberSoft,
    marginBottom: spacing.md,
  },
  cardTitle: {
    ...type.headlineSm,
    fontSize: 16,
  },
  cardDesc: {
    ...type.bodySm,
    color: colors.secondary,
    marginTop: 4,
    lineHeight: 17,
  },
  input: {
    marginTop: spacing.md,
    height: 48,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.lg,
    backgroundColor: colors.surfaceContainer,
    borderWidth: 1,
    borderColor: colors.outlineFaint,
    ...type.bodyMd,
    color: colors.onSurface,
  },
  roleRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  roleChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 7,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.outlineFaint,
    backgroundColor: colors.surfaceContainer,
  },
  roleChipActive: {
    backgroundColor: colors.amberSoft,
    borderColor: colors.primaryContainer,
  },
  roleText: {
    ...type.labelSm,
    color: colors.secondary,
  },
  roleTextActive: {
    color: colors.onSurface,
  },
  error: {
    ...type.bodySm,
    color: '#ba1a1a',
    marginTop: spacing.sm,
  },
  primaryBtn: {
    marginTop: spacing.md,
    height: 46,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primaryContainer,
    ...shadows.accent,
  },
  btnDisabled: {
    opacity: 0.45,
  },
  btnPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.985 }],
  },
  primaryText: {
    ...type.labelLg,
    color: colors.onPrimaryContainer,
  },
  codeCard: {
    padding: spacing.lg,
    borderRadius: radii.xl,
    backgroundColor: colors.amberSoft,
    borderWidth: 1,
    borderColor: colors.primaryContainer,
  },
  codeLabel: {
    ...type.bodySm,
    color: colors.secondary,
  },
  code: {
    ...type.bodySm,
    fontFamily: 'monospace',
    color: colors.onSurface,
    marginTop: spacing.sm,
    lineHeight: 18,
  },
  shareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    marginTop: spacing.md,
    paddingVertical: 6,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineFaint,
  },
  shareText: {
    ...type.labelSm,
    color: colors.primary,
  },
  listHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.xs,
  },
  listTitle: {
    ...type.labelLg,
    color: colors.onSurface,
  },
  listCount: {
    ...type.labelSm,
    color: colors.secondary,
  },
  empty: {
    ...type.bodySm,
    color: colors.secondary,
    lineHeight: 17,
  },
  inviteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radii.lg,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
  },
  inviteIcon: {
    width: 30,
    height: 30,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceContainer,
  },
  inviteBody: {
    flex: 1,
  },
  inviteEmail: {
    ...type.labelMd,
    color: colors.onSurface,
  },
  inviteMeta: {
    ...type.bodySm,
    fontSize: 10.5,
    color: colors.secondary,
    marginTop: 1,
  },
  pressed: {
    opacity: 0.68,
  },
});
