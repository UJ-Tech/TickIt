import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  fetchChannels,
  fetchMessages,
  fetchNotes,
  sendMessage,
} from '../api/client';
import { ScreenFade } from '../components/warm';
import { useSession } from '../store/session';
import { useTasks } from '../store/tasks';
import { useWorkspace } from '../store/workspace';
import { colors, radii, shadows, spacing, type } from '../theme/tokens';

const DEMO_CHANNELS = [
  {
    id: 'demo-design-sync',
    name: 'design-sync',
    kind: 'topic',
    description: 'Wedges, spacing and the dock.',
  },
  {
    id: 'demo-ops-handoff',
    name: 'ops-handoff',
    kind: 'topic',
    description: 'Client approvals crossing into Ops B.',
  },
];

const DEMO_MESSAGES = [
  {
    id: 'demo-message-1',
    channel_id: 'demo-design-sync',
    user_id: 'demo-lena',
    author_name: 'Lena Park',
    body: 'Can you confirm the dock spacing before I hand the shell to Ops B?',
    created_at: new Date(Date.now() - 12 * 60 * 1000).toISOString(),
    linked_task_id: 'draft-shells',
  },
  {
    id: 'demo-message-2',
    channel_id: 'demo-design-sync',
    user_id: 'demo-marcus',
    author_name: 'Marcus Chen',
    body: '40px between the focus bar and the dock keeps the tap targets clean.',
    parent_message_id: 'demo-message-1',
    created_at: new Date(Date.now() - 9 * 60 * 1000).toISOString(),
  },
  {
    id: 'demo-message-3',
    channel_id: 'demo-ops-handoff',
    user_id: 'demo-elena',
    author_name: 'Elena Vance',
    body: 'The Q4 deliverables note is ready for the publish decision.',
    created_at: new Date(Date.now() - 26 * 60 * 1000).toISOString(),
  },
];

function formatWhen(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';

  return date.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function authorLabel(message, userId) {
  if (message.author_name) return message.author_name;
  if (message.user_id && message.user_id === userId) return 'You';
  return 'Teammate';
}

export default function ChannelsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const session = useSession();
  const workspace = useWorkspace();
  const { tasks } = useTasks();
  const demo = session.demo;

  const [channels, setChannels] = useState(demo ? DEMO_CHANNELS : []);
  const [activeId, setActiveId] = useState(demo ? DEMO_CHANNELS[0].id : null);
  const [messages, setMessages] = useState(demo ? DEMO_MESSAGES : []);
  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(!demo && Boolean(workspace.id));
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [body, setBody] = useState('');
  const [replyTo, setReplyTo] = useState(null);
  const [linkedTaskId, setLinkedTaskId] = useState(null);
  const [linkedNoteId, setLinkedNoteId] = useState(null);

  useEffect(() => {
    let active = true;

    if (demo || !workspace.id) {
      return undefined;
    }

    Promise.all([
      fetchChannels(workspace.id),
      fetchNotes(workspace.id).catch(() => ({ notes: [] })),
    ])
      .then(([channelData, noteData]) => {
        if (!active) return;

        const nextChannels = channelData?.channels ?? [];
        setChannels(nextChannels);
        setNotes(noteData?.notes ?? []);
        setActiveId((current) =>
          nextChannels.some((channel) => channel.id === current)
            ? current
            : nextChannels[0]?.id ?? null,
        );
      })
      .catch((err) => {
        if (active) setError(err?.message || 'Unable to load channels.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [demo, workspace.id]);

  useEffect(() => {
    let active = true;

    if (demo || !workspace.id || !activeId) return undefined;

    // Poll the channel while it is open so teammates' messages and thread
    // replies appear without a manual refresh.
    const load = () =>
      fetchMessages(workspace.id, activeId)
        .then((data) => {
          if (active) setMessages(data?.messages ?? []);
        })
        .catch((err) => {
          if (active) setError(err?.message || 'Unable to load messages.');
        });

    load();
    const timer = setInterval(load, 8000);

    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [demo, workspace.id, activeId]);

  const activeChannel = channels.find((channel) => channel.id === activeId);

  const taskTitles = useMemo(
    () => new Map(tasks.map((task) => [task.id, task.title])),
    [tasks],
  );
  const noteTitles = useMemo(
    () => new Map(notes.map((note) => [note.id, note.title || 'Untitled note'])),
    [notes],
  );

  // A reply whose parent is outside the current page still has to appear, so
  // anything without a visible parent is promoted to a root message.
  const loadedIds = new Set(messages.map((message) => message.id));
  const topLevel = messages.filter(
    (message) =>
      !message.parent_message_id || !loadedIds.has(message.parent_message_id),
  );
  const repliesFor = (id) =>
    messages.filter((message) => message.parent_message_id === id);

  function selectChannel(id) {
    setActiveId(id);
    setError('');
    setBody('');
    setMessages([]);
    setReplyTo(null);
    setLinkedTaskId(null);
    setLinkedNoteId(null);
  }

  async function send() {
    const text = body.trim();
    if (!text || sending) return;

    const payload = {
      body: text,
      ...(replyTo ? { parent_message_id: replyTo.id } : null),
      ...(linkedTaskId ? { linked_task_id: linkedTaskId } : null),
      ...(linkedNoteId ? { linked_note_id: linkedNoteId } : null),
    };

    if (demo) {
      setMessages((current) => [
        ...current,
        {
          id: `demo-local-${Date.now()}`,
          channel_id: activeId,
          user_id: 'demo',
          author_name: 'You',
          created_at: new Date().toISOString(),
          ...payload,
        },
      ]);
      setBody('');
      setReplyTo(null);
      setLinkedTaskId(null);
      setLinkedNoteId(null);
      return;
    }

    if (!workspace.id || !activeId) return;

    setSending(true);
    setError('');

    try {
      const data = await sendMessage(workspace.id, activeId, payload);
      const saved = data?.message;

      if (saved) setMessages((current) => [...current, saved]);
      setBody('');
      setReplyTo(null);
      setLinkedTaskId(null);
      setLinkedNoteId(null);
    } catch (err) {
      setError(err?.message || 'Unable to send the message.');
    } finally {
      setSending(false);
    }
  }

  function close() {
    if (router.canGoBack()) router.back();
    else router.replace('/today');
  }

  function renderMessage(message, nested = false) {
    const replies = nested ? [] : repliesFor(message.id);
    const isMine = message.user_id === session.user?.id;
    const linkedTask = message.linked_task_id
      ? taskTitles.get(message.linked_task_id)
      : null;
    const linkedNote = message.linked_note_id
      ? noteTitles.get(message.linked_note_id)
      : null;

    return (
      <View
        key={message.id}
        style={[styles.messageCard, nested && styles.replyCard]}
      >
        <View style={styles.messageTop}>
          <Text style={styles.author}>
            {authorLabel(message, session.user?.id)}
            {isMine ? ' · you' : ''}
          </Text>
          <Text style={styles.when}>{formatWhen(message.created_at)}</Text>
        </View>

        <Text style={styles.messageBody}>{message.body}</Text>

        {linkedTask || linkedNote ? (
          <View style={styles.linkRow}>
            {linkedTask ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Open linked task ${linkedTask}`}
                onPress={() =>
                  router.push({
                    pathname: '/task-edit',
                    params: { id: message.linked_task_id },
                  })
                }
                style={({ pressed }) => [
                  styles.linkChip,
                  pressed && styles.pressed,
                ]}
              >
                <Ionicons
                  name="checkbox-outline"
                  size={11}
                  color={colors.primary}
                />
                <Text style={styles.linkText} numberOfLines={1}>
                  {linkedTask}
                </Text>
              </Pressable>
            ) : null}

            {linkedNote ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Open linked note ${linkedNote}`}
                onPress={() =>
                  router.push({
                    pathname: '/note-editor',
                    params: { id: message.linked_note_id },
                  })
                }
                style={({ pressed }) => [
                  styles.linkChip,
                  pressed && styles.pressed,
                ]}
              >
                <Ionicons
                  name="document-text-outline"
                  size={11}
                  color={colors.primary}
                />
                <Text style={styles.linkText} numberOfLines={1}>
                  {linkedNote}
                </Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        {!nested ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Reply to message"
            onPress={() => setReplyTo(message)}
            style={({ pressed }) => [styles.replyBtn, pressed && styles.pressed]}
          >
            <Ionicons name="return-down-forward" size={12} color={colors.primary} />
            <Text style={styles.replyText}>
              Reply{replies.length > 0 ? ` · ${replies.length}` : ''}
            </Text>
          </Pressable>
        ) : null}

        {replies.map((reply) => renderMessage(reply, true))}
      </View>
    );
  }

  return (
    <ScreenFade style={styles.root}>
      <View style={[styles.header, { paddingTop: insets.top + 14 }]}>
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
          <Text style={styles.headerTitle}>Channels &amp; Threads</Text>
          <Text style={styles.headerSub}>
            {demo
              ? 'Demo workspace · replies stay on device'
              : workspace.name || 'Keep the conversation next to the work'}
          </Text>
        </View>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.channelScroll}
        contentContainerStyle={styles.channelRow}
      >
        {channels.map((channel) => {
          const active = channel.id === activeId;

          return (
            <Pressable
              key={channel.id}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              onPress={() => selectChannel(channel.id)}
              style={({ pressed }) => [
                styles.channelChip,
                active && styles.channelChipActive,
                pressed && styles.pressed,
              ]}
            >
              <Text
                style={[
                  styles.channelText,
                  active && styles.channelTextActive,
                ]}
                numberOfLines={1}
              >
                #{channel.name}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.messageList}
        showsVerticalScrollIndicator={false}
      >
        {!demo && !workspace.id ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>Channels need a workspace</Text>
            <Text style={styles.emptyText}>
              Sign in to join your team channels. Demo messages are available
              without an account.
            </Text>
          </View>
        ) : loading ? (
          <View style={styles.loading}>
            <ActivityIndicator size="small" color={colors.primary} />
            <Text style={styles.loadingText}>Loading channels…</Text>
          </View>
        ) : !activeChannel ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>No channels yet</Text>
            <Text style={styles.emptyText}>
              This workspace has no channels. A teammate can create one from the
              Tickit workspace.
            </Text>
          </View>
        ) : topLevel.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>Start #{activeChannel.name}</Text>
            <Text style={styles.emptyText}>
              {activeChannel.description ||
                'Post the first note so the work has a place to land.'}
            </Text>
          </View>
        ) : (
          topLevel.map((message) => renderMessage(message))
        )}
      </ScrollView>

      <View style={[styles.composer, { paddingBottom: insets.bottom + 10 }]}>
        {error ? <Text style={styles.error}>{error}</Text> : null}

        {replyTo ? (
          <View style={styles.replyBanner}>
            <Text style={styles.replyBannerText} numberOfLines={1}>
              Replying to {authorLabel(replyTo, session.user?.id)}: {replyTo.body}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Cancel reply"
              onPress={() => setReplyTo(null)}
              style={({ pressed }) => pressed && styles.pressed}
            >
              <Ionicons name="close" size={14} color={colors.secondary} />
            </Pressable>
          </View>
        ) : null}

        {!demo ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.attachRow}
          >
            <Text style={styles.attachLabel}>LINK</Text>

            {tasks.slice(0, 6).map((task) => (
              <Pressable
                key={task.id}
                accessibilityRole="button"
                accessibilityLabel={`Link task ${task.title}`}
                accessibilityState={{ selected: linkedTaskId === task.id }}
                onPress={() =>
                  setLinkedTaskId((current) =>
                    current === task.id ? null : task.id,
                  )
                }
                style={({ pressed }) => [
                  styles.attachChip,
                  linkedTaskId === task.id && styles.attachChipActive,
                  pressed && styles.pressed,
                ]}
              >
                <Text
                  style={[
                    styles.attachText,
                    linkedTaskId === task.id && styles.attachTextActive,
                  ]}
                  numberOfLines={1}
                >
                  {task.title}
                </Text>
              </Pressable>
            ))}

            {notes.slice(0, 4).map((note) => (
              <Pressable
                key={note.id}
                accessibilityRole="button"
                accessibilityLabel={`Link note ${note.title || 'Untitled note'}`}
                accessibilityState={{ selected: linkedNoteId === note.id }}
                onPress={() =>
                  setLinkedNoteId((current) =>
                    current === note.id ? null : note.id,
                  )
                }
                style={({ pressed }) => [
                  styles.attachChip,
                  linkedNoteId === note.id && styles.attachChipActive,
                  pressed && styles.pressed,
                ]}
              >
                <Text
                  style={[
                    styles.attachText,
                    linkedNoteId === note.id && styles.attachTextActive,
                  ]}
                  numberOfLines={1}
                >
                  {note.title || 'Untitled note'}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        ) : null}

        <View style={styles.inputRow}>
          <TextInput
            value={body}
            onChangeText={setBody}
            placeholder={
              activeChannel ? `Message #${activeChannel.name}` : 'Message'
            }
            placeholderTextColor={colors.secondary}
            style={styles.input}
            multiline
            maxLength={4000}
            editable={Boolean(activeId) && !sending}
          />

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Send message"
            accessibilityState={{ disabled: !body.trim() || sending }}
            disabled={!body.trim() || sending}
            onPress={send}
            style={({ pressed }) => [
              styles.sendBtn,
              (!body.trim() || sending) && styles.sendDisabled,
              pressed && styles.pressed,
            ]}
          >
            {sending ? (
              <ActivityIndicator size="small" color={colors.onPrimaryContainer} />
            ) : (
              <Ionicons
                name="arrow-up"
                size={18}
                color={colors.onPrimaryContainer}
              />
            )}
          </Pressable>
        </View>
      </View>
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.md,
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
  },
  channelScroll: {
    flexGrow: 0,
  },
  channelRow: {
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.md,
    gap: spacing.sm,
  },
  channelChip: {
    paddingHorizontal: spacing.lg,
    paddingVertical: 8,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainer,
  },
  channelChipActive: {
    backgroundColor: colors.inverseSurface,
  },
  channelText: {
    ...type.labelMd,
    fontSize: 10.5,
    color: colors.onSurface,
  },
  channelTextActive: {
    color: colors.primaryContainer,
  },
  messageList: {
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.lg,
    gap: spacing.md,
  },
  messageCard: {
    padding: spacing.lg,
    borderRadius: radii.xl,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
    ...shadows.card,
  },
  replyCard: {
    marginTop: spacing.sm,
    padding: spacing.md,
    borderRadius: radii.lg,
    backgroundColor: colors.surfaceContainer,
    borderColor: 'transparent',
  },
  messageTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  author: {
    ...type.labelMd,
    fontSize: 10.5,
    color: colors.primary,
  },
  when: {
    ...type.bodySm,
    fontSize: 9.5,
  },
  messageBody: {
    ...type.bodyMd,
    fontSize: 12.5,
    lineHeight: 18,
    color: colors.onSurface,
    marginTop: spacing.xs,
  },
  linkRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginTop: spacing.sm,
  },
  linkChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    maxWidth: '100%',
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
    borderRadius: radii.pill,
    backgroundColor: colors.amberSoft,
  },
  linkText: {
    ...type.labelSm,
    fontSize: 9,
    letterSpacing: 0,
    color: colors.primary,
    flexShrink: 1,
  },
  replyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
    marginTop: spacing.sm,
    paddingVertical: 2,
  },
  replyText: {
    ...type.labelSm,
    fontSize: 9.5,
    color: colors.primary,
    letterSpacing: 0,
  },
  composer: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    gap: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.hairline,
    backgroundColor: colors.surface,
  },
  replyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: 7,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceContainer,
  },
  replyBannerText: {
    ...type.bodySm,
    fontSize: 10,
    flex: 1,
    color: colors.secondary,
  },
  attachRow: {
    alignItems: 'center',
    gap: spacing.xs,
  },
  attachLabel: {
    ...type.labelSm,
    fontSize: 8.5,
    color: colors.secondary,
    marginRight: 2,
  },
  attachChip: {
    maxWidth: 140,
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainer,
  },
  attachChipActive: {
    backgroundColor: colors.primaryContainer,
  },
  attachText: {
    ...type.labelSm,
    fontSize: 9,
    letterSpacing: 0,
    color: colors.secondary,
  },
  attachTextActive: {
    color: colors.onPrimaryContainer,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
  },
  input: {
    flex: 1,
    minHeight: 42,
    maxHeight: 110,
    paddingHorizontal: spacing.lg,
    paddingVertical: 11,
    borderRadius: radii.lg,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineFaint,
    ...type.bodyMd,
    fontSize: 12.5,
    color: colors.onSurface,
  },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primaryContainer,
    ...shadows.accent,
  },
  sendDisabled: {
    opacity: 0.45,
  },
  emptyCard: {
    padding: spacing.xl,
    borderRadius: radii.xl,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
    alignItems: 'center',
  },
  emptyTitle: {
    ...type.headlineSm,
    fontSize: 15,
    textAlign: 'center',
  },
  emptyText: {
    ...type.bodySm,
    fontSize: 11,
    lineHeight: 16,
    textAlign: 'center',
    marginTop: 4,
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
  error: {
    ...type.bodySm,
    fontSize: 10.5,
    color: '#ba1a1a',
  },
  pressed: {
    opacity: 0.68,
  },
});
