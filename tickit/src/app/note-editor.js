import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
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

import { createNote, fetchNote, updateNote } from '../api/client';
import { ScreenFade } from '../components/warm';
import { enqueueSyncOperation } from '../store/sync';
import { useWorkspace } from '../store/workspace';
import { uuidv4 } from '../utils/ids';
import { colors, radii, shadows, spacing, type } from '../theme/tokens';

/**
 * Create or edit a note in the active workspace. A note is opened with
 * `/note-editor?id=<uuid>`; without an id the screen starts a new draft.
 */
export default function NoteEditorScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams();
  const workspace = useWorkspace();

  const requestedId = typeof params.id === 'string' ? params.id : null;

  const [noteId, setNoteId] = useState(requestedId);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [loading, setLoading] = useState(Boolean(requestedId));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [queued, setQueued] = useState(false);
  const [version, setVersion] = useState(undefined);

  useEffect(() => {
    let active = true;

    if (!requestedId || !workspace.id) return undefined;

    fetchNote(workspace.id, requestedId)
      .then((data) => {
        if (!active) return;
        const note = data?.note ?? data;
        setTitle(note?.title ?? '');
        setContent(note?.content ?? '');
        setVersion(note?.version);
      })
      .catch((loadError) => {
        if (active) setError(loadError.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [requestedId, workspace.id]);

  const canSave =
    Boolean(workspace.id) && title.trim().length > 0 && !saving && !loading;

  function close() {
    if (router.canGoBack()) router.back();
    else router.replace('/boards');
  }

  async function save() {
    if (!canSave) return;

    setSaving(true);
    setError('');
    setSaved(false);

    const payload = { title: title.trim(), content };

    try {
      const data = noteId
        ? await updateNote(workspace.id, noteId, payload)
        : await createNote(workspace.id, payload);
      const note = data?.note ?? data;

      if (!noteId && note?.id) setNoteId(note.id);
      setVersion(note?.version ?? version);
      setQueued(false);
      setSaved(true);
    } catch (saveError) {
      // Network / server outages are queued; validation errors are not.
      const queueable = !saveError?.status || saveError.status >= 500;

      if (!queueable) {
        setError(saveError?.message || 'Unable to save the note.');
        return;
      }

      const entityId = noteId || uuidv4();
      if (!noteId) setNoteId(entityId);

      enqueueSyncOperation({
        workspaceId: workspace.id,
        entityType: 'note',
        entityId,
        operation: 'upsert',
        baseVersion: version,
        payload,
      });

      setQueued(true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <ScreenFade style={styles.root}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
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
              accessibilityLabel="Back"
              onPress={close}
              style={({ pressed }) => [
                styles.iconBtn,
                pressed && styles.pressed,
              ]}
            >
              <Ionicons name="arrow-back" size={18} color={colors.onSurface} />
            </Pressable>

            <View style={styles.headerCopy}>
              <Text style={styles.headerTitle}>
                {noteId ? 'Edit note' : 'New note'}
              </Text>
              <Text style={styles.headerSub}>{workspace.name}</Text>
            </View>

            <View style={styles.workspaceBadge}>
              <Ionicons
                name="lock-closed-outline"
                size={11}
                color={colors.secondary}
              />
              <Text style={styles.workspaceBadgeText}>
                {workspace.mode === 'team' ? 'Team' : 'Personal'}
              </Text>
            </View>
          </View>

          {!workspace.id ? (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Notes need an account</Text>
              <Text style={styles.cardDesc}>
                You are exploring the demo. Sign in to write notes that sync to
                your workspace.
              </Text>
            </View>
          ) : loading ? (
            <View style={styles.loading}>
              <ActivityIndicator size="small" color={colors.primary} />
              <Text style={styles.loadingText}>Opening note…</Text>
            </View>
          ) : (
            <>
              <View style={styles.card}>
                <Text style={styles.label}>Title</Text>
                <TextInput
                  accessibilityLabel="Note title"
                  value={title}
                  onChangeText={(value) => {
                    setTitle(value);
                    setSaved(false);
                    if (error) setError('');
                  }}
                  placeholder="e.g. Sprint 14 retrospective"
                  placeholderTextColor={colors.secondary}
                  maxLength={200}
                  returnKeyType="next"
                  style={styles.titleInput}
                />

                <Text style={[styles.label, styles.contentLabel]}>
                  Content
                </Text>
                <TextInput
                  accessibilityLabel="Note content"
                  value={content}
                  onChangeText={(value) => {
                    setContent(value);
                    setSaved(false);
                    if (error) setError('');
                  }}
                  placeholder="Write the thinking, decisions, and next steps…"
                  placeholderTextColor={colors.secondary}
                  multiline
                  textAlignVertical="top"
                  style={styles.bodyInput}
                />

                <View style={styles.metaRow}>
                  <Text style={styles.metaText}>
                    {content.trim()
                      ? `${content.trim().split(/\s+/).length} words`
                      : 'Empty note'}
                  </Text>
                  <Text style={styles.metaText}>{title.length}/200</Text>
                </View>
              </View>

              {error ? <Text style={styles.error}>{error}</Text> : null}

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Save note"
                accessibilityState={{ disabled: !canSave, busy: saving }}
                disabled={!canSave}
                onPress={save}
                style={({ pressed }) => [
                  styles.saveBtn,
                  !canSave && styles.saveBtnDisabled,
                  pressed && canSave && styles.btnPressed,
                ]}
              >
                {saving ? (
                  <ActivityIndicator
                    size="small"
                    color={colors.onPrimaryContainer}
                  />
                ) : (
                  <Text style={styles.saveText}>
                    {noteId ? 'Save changes' : 'Create note'}
                  </Text>
                )}
              </Pressable>

              {saved ? (
                <View style={styles.savedRow}>
                  <Ionicons
                    name="checkmark-circle"
                    size={15}
                    color={colors.emerald}
                  />
                  <Text style={styles.savedText}>
                    Saved to {workspace.name}
                  </Text>
                </View>
              ) : queued ? (
                <View style={styles.savedRow}>
                  <Ionicons
                    name="cloud-offline-outline"
                    size={15}
                    color={colors.primary}
                  />
                  <Text style={styles.queuedText}>
                    Queued — syncs when the workspace is online
                  </Text>
                </View>
              ) : (
                <Text style={styles.hint}>
                  Notes sync to this workspace through the Tickit API.
                </Text>
              )}
            </>
          )}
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
  content: {
    paddingHorizontal: spacing.xl,
    gap: spacing.lg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineFaint,
    alignItems: 'center',
    justifyContent: 'center',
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
  workspaceBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainer,
  },
  workspaceBadgeText: {
    ...type.labelSm,
    color: colors.secondary,
  },
  card: {
    padding: spacing.lg,
    borderRadius: radii.xl,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
    ...shadows.card,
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
  label: {
    ...type.labelSm,
    color: colors.secondary,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  contentLabel: {
    marginTop: spacing.lg,
  },
  titleInput: {
    marginTop: spacing.xs,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.outlineFaint,
    ...type.headlineSm,
    fontSize: 18,
    color: colors.onSurface,
  },
  bodyInput: {
    marginTop: spacing.xs,
    minHeight: 220,
    paddingVertical: spacing.sm,
    ...type.bodyMd,
    color: colors.onSurface,
    lineHeight: 21,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: spacing.sm,
  },
  metaText: {
    ...type.bodySm,
    fontSize: 10.5,
    color: colors.secondary,
  },
  error: {
    ...type.bodySm,
    color: '#ba1a1a',
  },
  saveBtn: {
    height: 48,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primaryContainer,
    ...shadows.accent,
  },
  saveBtnDisabled: {
    opacity: 0.45,
  },
  btnPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.985 }],
  },
  saveText: {
    ...type.labelLg,
    color: colors.onPrimaryContainer,
  },
  savedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  savedText: {
    ...type.bodySm,
    color: colors.emerald,
  },
  queuedText: {
    ...type.bodySm,
    color: colors.primary,
  },
  hint: {
    ...type.bodySm,
    color: colors.secondary,
    textAlign: 'center',
  },
  loading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xxl,
  },
  loadingText: {
    ...type.bodySm,
    color: colors.secondary,
  },
  pressed: {
    opacity: 0.68,
  },
});
