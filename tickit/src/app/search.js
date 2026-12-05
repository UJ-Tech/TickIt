import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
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

import { searchWorkspace } from '../api/client';
import { ScreenFade } from '../components/warm';
import { useSession } from '../store/session';
import { useTasks } from '../store/tasks';
import { useWorkspace } from '../store/workspace';
import { colors, radii, shadows, spacing, type } from '../theme/tokens';

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'tasks', label: 'Tasks' },
  { key: 'notes', label: 'Notes' },
  { key: 'boards', label: 'Boards' },
];

const EMPTY_RESULTS = { tasks: [], notes: [], boards: [] };

function formatWhen(value) {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString();
}

function snippet(text) {
  if (!text) return '';
  const flat = String(text).replace(/\s+/g, ' ').trim();
  return flat.length > 110 ? `${flat.slice(0, 110)}…` : flat;
}

export default function SearchScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const session = useSession();
  const workspace = useWorkspace();
  const { tasks } = useTasks();
  const demo = session.demo;

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [results, setResults] = useState(EMPTY_RESULTS);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const term = query.trim();

  useEffect(() => {
    if (!term) return undefined;

    let active = true;

    const timer = setTimeout(async () => {
      if (demo || !workspace.id) {
        const needle = term.toLowerCase();
        const matched = tasks
          .filter(
            (task) =>
              (task.title || '').toLowerCase().includes(needle) ||
              (task.description || '').toLowerCase().includes(needle),
          )
          .slice(0, 20)
          .map((task) => ({
            id: task.id,
            title: task.title,
            description: task.description,
            status: task.status,
            updated_at: task.updatedAt,
          }));

        setResults({ ...EMPTY_RESULTS, tasks: matched });
        setLoading(false);
        setError('');
        return;
      }

      setLoading(true);
      setError('');

      try {
        const data = await searchWorkspace(workspace.id, { q: term });

        if (!active) return;

        setResults({
          tasks: data?.tasks ?? [],
          notes: data?.notes ?? [],
          boards: data?.boards ?? [],
        });
      } catch (searchError) {
        if (active) {
          setError(searchError?.message || 'Unable to search this workspace.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }, 300);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [term, demo, workspace.id, tasks]);

  const sections = [
    {
      key: 'tasks',
      label: 'TASKS',
      icon: 'checkbox-outline',
      items: results.tasks,
      open: (item) =>
        router.push({ pathname: '/task-edit', params: { id: item.id } }),
      meta: (item) => item.status || 'task',
      body: (item) => snippet(item.description),
    },
    {
      key: 'notes',
      label: 'NOTES',
      icon: 'document-text-outline',
      items: results.notes,
      open: (item) =>
        router.push({ pathname: '/note-editor', params: { id: item.id } }),
      meta: () => 'note',
      body: (item) => snippet(item.content),
    },
    {
      key: 'boards',
      label: 'BOARDS',
      icon: 'grid-outline',
      items: results.boards,
      open: () => router.push('/boards'),
      meta: (item) => item.kind || 'board',
      body: (item) => snippet(item.description),
    },
  ].filter((section) => {
    if (filter !== 'all' && section.key !== filter) return false;
    return true;
  });

  const total = results.tasks.length + results.notes.length + results.boards.length;

  function close() {
    if (router.canGoBack()) router.back();
    else router.replace('/today');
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
            accessibilityLabel="Close search"
            onPress={close}
            style={({ pressed }) => [
              styles.iconBtn,
              pressed && styles.pressed,
            ]}
          >
            <Ionicons name="arrow-back" size={18} color={colors.onSurface} />
          </Pressable>

          <View style={styles.headerCopy}>
            <Text style={styles.headerTitle}>Search</Text>
            <Text style={styles.headerSub}>
              {workspace.name || 'Find anything in this workspace'}
            </Text>
          </View>
        </View>

        <View style={styles.searchBox}>
          <Ionicons name="search" size={17} color={colors.secondary} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Tasks, notes, boards…"
            placeholderTextColor={colors.secondary}
            style={styles.input}
            autoFocus
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="search"
            maxLength={120}
            accessibilityLabel="Search the workspace"
          />

          {query ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Clear search"
              onPress={() => setQuery('')}
              style={({ pressed }) => pressed && styles.pressed}
            >
              <Ionicons
                name="close-circle"
                size={17}
                color={colors.secondary}
              />
            </Pressable>
          ) : null}
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filters}
        >
          {FILTERS.map((item) => {
            const active = filter === item.key;

            return (
              <Pressable
                key={item.key}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                onPress={() => setFilter(item.key)}
                style={({ pressed }) => [
                  styles.filterChip,
                  active && styles.filterChipActive,
                  pressed && styles.pressed,
                ]}
              >
                <Text
                  style={[
                    styles.filterText,
                    active && styles.filterTextActive,
                  ]}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {demo ? (
          <Text style={styles.demoNote}>
            Demo search looks at the local task list only.
          </Text>
        ) : null}

        {error ? <Text style={styles.error}>{error}</Text> : null}

        {!term ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIcon}>
              <Ionicons name="search-outline" size={22} color={colors.secondary} />
            </View>
            <Text style={styles.emptyTitle}>Search your workspace</Text>
            <Text style={styles.emptyText}>
              Titles and descriptions from tasks, notes and boards.
            </Text>
          </View>
        ) : loading ? (
          <View style={styles.loading}>
            <ActivityIndicator size="small" color={colors.primary} />
            <Text style={styles.loadingText}>Searching…</Text>
          </View>
        ) : total === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>No matches for “{term}”</Text>
            <Text style={styles.emptyText}>
              Try a shorter phrase, or switch the result filter.
            </Text>
          </View>
        ) : (
          <>
            <Text style={styles.resultCount}>
              {total} {total === 1 ? 'result' : 'results'}
            </Text>

            {sections.map((section) =>
              section.items.length === 0 ? null : (
                <View key={section.key} style={styles.section}>
                  <Text style={styles.sectionLabel}>{section.label}</Text>

                  {section.items.map((item) => (
                    <Pressable
                      key={`${section.key}-${item.id}`}
                      accessibilityRole="button"
                      accessibilityLabel={`Open ${item.title || section.label}`}
                      onPress={() => section.open(item)}
                      style={({ pressed }) => [
                        styles.resultCard,
                        pressed && styles.pressed,
                      ]}
                    >
                      <View style={styles.resultIcon}>
                        <Ionicons
                          name={section.icon}
                          size={14}
                          color={colors.primary}
                        />
                      </View>

                      <View style={styles.resultCopy}>
                        <Text style={styles.resultTitle} numberOfLines={1}>
                          {item.title || 'Untitled'}
                        </Text>
                        {section.body(item) ? (
                          <Text style={styles.resultBody} numberOfLines={2}>
                            {section.body(item)}
                          </Text>
                        ) : null}
                        <Text style={styles.resultMeta}>
                          {String(section.meta(item)).toUpperCase()}
                          {item.updated_at
                            ? ` · ${formatWhen(item.updated_at)}`
                            : ''}
                        </Text>
                      </View>

                      <Ionicons
                        name="chevron-forward"
                        size={14}
                        color={colors.secondary}
                      />
                    </Pressable>
                  ))}
                </View>
              ),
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
    gap: spacing.md,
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
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    minHeight: 46,
    borderRadius: radii.lg,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineFaint,
  },
  input: {
    flex: 1,
    paddingVertical: 11,
    ...type.bodyMd,
    fontSize: 13,
    color: colors.onSurface,
  },
  filters: {
    gap: spacing.sm,
  },
  filterChip: {
    paddingHorizontal: spacing.lg,
    paddingVertical: 8,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainer,
  },
  filterChipActive: {
    backgroundColor: colors.inverseSurface,
  },
  filterText: {
    ...type.labelMd,
    fontSize: 10,
    color: colors.onSurface,
  },
  filterTextActive: {
    color: colors.primaryContainer,
  },
  demoNote: {
    ...type.bodySm,
    fontSize: 10,
    color: colors.secondary,
  },
  error: {
    ...type.bodySm,
    fontSize: 10.5,
    color: '#ba1a1a',
  },
  resultCount: {
    ...type.labelSm,
    fontSize: 9,
    color: colors.secondary,
  },
  section: {
    gap: spacing.sm,
  },
  sectionLabel: {
    ...type.labelSm,
    fontSize: 8.5,
    letterSpacing: 0.9,
    color: colors.secondary,
    marginTop: spacing.xs,
  },
  resultCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radii.lg,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
    ...shadows.chip,
  },
  resultIcon: {
    width: 34,
    height: 34,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.amberSoft,
  },
  resultCopy: {
    flex: 1,
  },
  resultTitle: {
    ...type.labelLg,
    fontSize: 12,
  },
  resultBody: {
    ...type.bodySm,
    fontSize: 10.5,
    lineHeight: 15,
    marginTop: 2,
    color: colors.secondary,
  },
  resultMeta: {
    ...type.labelSm,
    fontSize: 8,
    letterSpacing: 0.4,
    color: colors.secondary,
    marginTop: 4,
  },
  emptyCard: {
    alignItems: 'center',
    padding: spacing.xl,
    borderRadius: radii.xl,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
  },
  emptyIcon: {
    width: 46,
    height: 46,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceContainer,
    marginBottom: spacing.md,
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
  pressed: {
    opacity: 0.68,
  },
});
