import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  createApproval,
  createChecklistItem,
  createNote,
  decideApproval,
  deleteNote,
  fetchFiles,
  fetchApprovals,
  fetchChecklists,
  fetchNote,
  getFileDownloadUrl,
  updateChecklistItem,
  updateNote,
} from '../api/client';
import { ScreenFade } from '../components/warm';
import { enqueueSyncOperation } from '../store/sync';
import { addTask } from '../store/tasks';
import { useWorkspace } from '../store/workspace';
import { pickDocument } from '../utils/documentPicker';
import { uploadWorkspaceFile } from '../utils/fileUpload';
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
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [queued, setQueued] = useState(false);
  const [version, setVersion] = useState(undefined);
  const [attaching, setAttaching] = useState(false);
  const [attachedFile, setAttachedFile] = useState('');
  const [attachError, setAttachError] = useState('');
  const [attachments, setAttachments] = useState([]);
  const [checklist, setChecklist] = useState([]);
  const [newCheckLabel, setNewCheckLabel] = useState('');
  const [approval, setApproval] = useState(null);
  const [workflowMsg, setWorkflowMsg] = useState('');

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

    fetchChecklists(workspace.id, requestedId)
      .then((data) => {
        if (active) setChecklist(data?.items || []);
      })
      .catch(() => {});

    fetchApprovals(workspace.id)
      .then((data) => {
        if (!active) return;
        const match = (data?.approvals || []).find(
          (item) => item.target_type === 'note' && item.target_id === requestedId,
        );
        if (match) setApproval(match);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [requestedId, workspace.id]);

  useEffect(() => {
    let active = true;

    // Nothing to fetch yet. The list is derived below instead of clearing
    // state inside the effect, which would trigger a render on every mount.
    if (!workspace.id || !noteId) return undefined;

    fetchFiles(workspace.id)
      .then((data) => {
        if (active) {
          setAttachments((data?.files || []).filter((file) => file.note_id === noteId));
        }
      })
      .catch(() => {
        if (active) setAttachments([]);
      });

    return () => {
      active = false;
    };
  }, [workspace.id, noteId]);

  const visibleAttachments = workspace.id && noteId ? attachments : [];

  const canSave =
    Boolean(workspace.id) && title.trim().length > 0 && !saving && !loading;

  function close() {
    if (router.canGoBack()) router.back();
    else router.replace('/boards');
  }

  async function attachFile() {
    if (!workspace.id || !noteId || attaching) return;

    setAttaching(true);
    setAttachError('');
    setAttachedFile('');

    const picked = await pickDocument();

    if (picked.cancelled) {
      setAttaching(false);
      return;
    }

    if (picked.error) {
      setAttachError(picked.error);
      setAttaching(false);
      return;
    }

    try {
      const data = await uploadWorkspaceFile(workspace.id, picked.asset, {
        note_id: noteId,
      });

      const file = data?.file;
      setAttachedFile(file?.file_name || picked.asset.file_name);
      if (file) setAttachments((previous) => [file, ...previous]);
    } catch (fileError) {
      setAttachError(fileError?.message || 'Unable to attach the file.');
    } finally {
      setAttaching(false);
    }
  }

  async function addCheckItem() {
    const label = newCheckLabel.trim();
    if (!workspace.id || !noteId || !label) return;
    setNewCheckLabel('');
    try {
      const data = await createChecklistItem(workspace.id, noteId, {
        label,
        position: checklist.length,
      });
      if (data?.item) setChecklist((prev) => [...prev, data.item]);
    } catch (err) {
      setError(err?.message || 'Unable to add checklist item.');
    }
  }

  async function toggleCheckItem(item) {
    if (!workspace.id || !noteId) return;
    const next = !item.checked;
    setChecklist((prev) =>
      prev.map((row) => (row.id === item.id ? { ...row, checked: next } : row)),
    );
    try {
      await updateChecklistItem(workspace.id, noteId, item.id, {
        checked: next,
      });
    } catch {
      setChecklist((prev) =>
        prev.map((row) =>
          row.id === item.id ? { ...row, checked: item.checked } : row,
        ),
      );
    }
  }

  async function handleConvertToTask() {
    if (!title.trim() || !noteId) {
      setWorkflowMsg('Save this note first, then create a linked task.');
      return;
    }
    await addTask({
      title: title.trim(),
      description: content.trim() || 'Converted from Note Editor.',
      kind: 'focus',
      metadata: { linked_note_id: noteId },
    });
    setWorkflowMsg('Created a task linked to this note.');
  }

  async function openAttachment(file) {
    if (!workspace.id) return;
    try {
      const data = await getFileDownloadUrl(workspace.id, file.id);
      if (!data?.signedUrl) throw new Error('The download link was unavailable.');
      await Linking.openURL(data.signedUrl);
    } catch (fileError) {
      setAttachError(fileError?.message || 'Unable to open the attachment.');
    }
  }

  async function handleSendForReview() {
    if (!workspace.id || !noteId) return;
    try {
      const data = await createApproval(workspace.id, {
        target_type: 'note',
        target_id: noteId,
      });
      if (data?.approval) setApproval(data.approval);
      setWorkflowMsg('Sent for review.');
    } catch (err) {
      setError(err?.message || 'Unable to send for review.');
    }
  }

  async function handleApproveNote() {
    if (!workspace.id || !approval?.id) return;
    try {
      const data = await decideApproval(workspace.id, approval.id, {
        status: 'approved',
      });
      if (data?.approval) setApproval(data.approval);
      setWorkflowMsg('Approved — connected rules can run.');
    } catch (err) {
      setError(err?.message || 'Unable to approve note.');
    }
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

              <View style={styles.attachCard}>
                <View style={styles.attachCopy}>
                  <Text style={styles.attachTitle}>Attachments</Text>
                  <Text style={styles.attachMeta}>
                    {!noteId
                      ? 'Save the note first, then attach a file.'
                      : attachedFile
                        ? `Attached ${attachedFile}`
                        : 'Attach a document to this note.'}
                  </Text>
                </View>

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Attach a file to this note"
                  accessibilityState={{ disabled: !noteId || attaching }}
                  disabled={!noteId || attaching}
                  onPress={attachFile}
                  style={({ pressed }) => [
                    styles.attachBtn,
                    (!noteId || attaching) && styles.attachBtnDisabled,
                    pressed && styles.pressed,
                  ]}
                >
                  {attaching ? (
                    <ActivityIndicator size="small" color={colors.primary} />
                  ) : (
                    <>
                      <Ionicons
                        name="attach"
                        size={14}
                        color={colors.primary}
                      />
                      <Text style={styles.attachBtnText}>Attach</Text>
                    </>
                  )}
                </Pressable>
              </View>

              {attachError ? (
                <Text style={styles.error}>{attachError}</Text>
              ) : null}

              {visibleAttachments.length > 0 ? (
                <View style={styles.attachmentList}>
                  {visibleAttachments.map((file) => (
                    <Pressable
                      key={file.id}
                      accessibilityRole="link"
                      accessibilityLabel={`Open ${file.file_name}`}
                      onPress={() => openAttachment(file)}
                      style={({ pressed }) => [
                        styles.attachmentRow,
                        pressed && styles.pressed,
                      ]}
                    >
                      <Ionicons name="document-outline" size={15} color={colors.primary} />
                      <Text style={styles.attachmentName} numberOfLines={1}>
                        {file.file_name}
                      </Text>
                      <Ionicons name="open-outline" size={14} color={colors.secondary} />
                    </Pressable>
                  ))}
                </View>
              ) : null}

              {noteId ? (
                <View style={styles.attachCard}>
                  <View style={styles.checklistWrap}>
                    <Text style={styles.attachTitle}>Checklist</Text>
                    {checklist.map((item) => (
                      <Pressable
                        key={item.id}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: Boolean(item.checked) }}
                        onPress={() => toggleCheckItem(item)}
                        style={styles.checkRow}
                      >
                        <Ionicons
                          name={item.checked ? 'checkbox' : 'square-outline'}
                          size={18}
                          color={item.checked ? colors.tertiary : colors.secondary}
                        />
                        <Text
                          style={[
                            styles.checkLabel,
                            item.checked && styles.checkLabelDone,
                          ]}
                        >
                          {item.label}
                        </Text>
                      </Pressable>
                    ))}
                    <View style={styles.checkInputRow}>
                      <TextInput
                        value={newCheckLabel}
                        onChangeText={setNewCheckLabel}
                        placeholder="Add checklist item..."
                        placeholderTextColor={colors.secondary}
                        onSubmitEditing={addCheckItem}
                        style={styles.checkInput}
                      />
                      <Pressable onPress={addCheckItem} style={styles.attachBtn}>
                        <Text style={styles.attachBtnText}>Add</Text>
                      </Pressable>
                    </View>
                  </View>
                </View>
              ) : null}

              <View style={styles.workflowRow}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ disabled: !noteId }}
                  disabled={!noteId}
                  onPress={handleConvertToTask}
                  style={[styles.attachBtn, !noteId && styles.attachBtnDisabled]}
                >
                  <Text style={styles.attachBtnText}>Convert to task</Text>
                </Pressable>
                {noteId && !approval ? (
                  <Pressable onPress={handleSendForReview} style={styles.attachBtn}>
                    <Text style={styles.attachBtnText}>Send for review</Text>
                  </Pressable>
                ) : null}
                {approval?.status === 'pending' ? (
                  <Pressable onPress={handleApproveNote} style={styles.attachBtn}>
                    <Text style={styles.attachBtnText}>Approve note</Text>
                  </Pressable>
                ) : null}
              </View>
              {workflowMsg ? (
                <Text style={styles.metaText}>{workflowMsg}</Text>
              ) : null}

              {noteId ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={
                    confirmDelete ? 'Confirm delete note' : 'Delete note'
                  }
                  disabled={deleting}
                  onPress={async () => {
                    if (!confirmDelete) {
                      setConfirmDelete(true);
                      return;
                    }

                    setDeleting(true);
                    try {
                      await deleteNote(workspace.id, noteId);
                      router.back();
                    } catch {
                      setDeleting(false);
                      setWorkflowMsg('Unable to delete this note. Try again.');
                    }
                  }}
                  style={({ pressed }) => [
                    styles.deleteBtn,
                    confirmDelete && styles.deleteBtnArmed,
                    pressed && styles.btnPressed,
                  ]}
                >
                  <Text
                    style={[
                      styles.deleteText,
                      confirmDelete && styles.deleteTextArmed,
                    ]}
                  >
                    {deleting
                      ? 'Deleting…'
                      : confirmDelete
                        ? 'Tap again to delete'
                        : 'Delete note'}
                  </Text>
                </Pressable>
              ) : null}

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
  attachCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radii.lg,
    backgroundColor: colors.surfaceContainerLow,
  },
  attachCopy: {
    flex: 1,
  },
  attachTitle: {
    ...type.labelLg,
    fontSize: 12,
  },
  attachMeta: {
    ...type.bodySm,
    fontSize: 10,
    marginTop: 2,
  },
  attachBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    minWidth: 84,
    height: 34,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
    backgroundColor: colors.amberSoft,
  },
  attachBtnDisabled: {
    opacity: 0.45,
  },
  attachBtnText: {
    ...type.labelMd,
    fontSize: 10,
    color: colors.primary,
  },
  attachmentList: {
    gap: spacing.xs,
  },
  attachmentRow: {
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceContainerLow,
  },
  attachmentName: {
    ...type.labelMd,
    flex: 1,
    fontSize: 11,
    color: colors.onSurface,
  },
  deleteBtn: {
    minHeight: 44,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff1f0',
    marginTop: spacing.sm,
  },
  deleteBtnArmed: {
    backgroundColor: '#ba1a1a',
  },
  deleteText: {
    ...type.labelMd,
    fontSize: 11,
    color: '#ba1a1a',
  },
  deleteTextArmed: {
    color: colors.white,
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
  checklistWrap: {
    flex: 1,
    gap: spacing.xs,
  },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: 4,
  },
  checkLabel: {
    ...type.bodySm,
    color: colors.onSurface,
    flex: 1,
  },
  checkLabelDone: {
    textDecorationLine: 'line-through',
    color: colors.secondary,
  },
  checkInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  checkInput: {
    flex: 1,
    ...type.bodySm,
    color: colors.onSurface,
    backgroundColor: colors.surfaceContainer,
    borderRadius: radii.md,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
  },
  workflowRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginTop: spacing.sm,
  },
});
