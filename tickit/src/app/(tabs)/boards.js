import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  addBoardColumn as addColumnToBoard,
  archiveBoard,
  hydrateBoards,
  loadBoardColumns,
  renameBoard,
  useBoards,
} from '../../store/boards';
import { hydrateNotes, useNotes } from '../../store/notes';
import {
  CheckGlyph,
  MoonGlyph,
  ScreenFade,
  WarmBottomBar,
  WarmHeader,
} from '../../components/warm';
import DraggableTask from '../../components/boards/DraggableTask';
import {
  groupByColumn,
  prioritizedTasks,
  quadrantsFor,
} from '../../data/boards';
import { isDoneStatus, TODAY_ORDINAL } from '../../data/tasks';
import { updateTask, useTasks } from '../../store/tasks';
import { useWorkspace } from '../../store/workspace';
import { colors, radii, shadows, spacing, type } from '../../theme/tokens';

const VIEWS = [
  { key: 'kanban', label: 'Kanban', glyph: '▥' },
  { key: 'eisenhower', label: 'Eisenhower', glyph: '⊞' },
  { key: 'list', label: 'List & Notes', glyph: '▤' },
];

const PRIORITY_LABEL = { urgent: 'P0', high: 'P1', normal: 'P2', low: 'P3' };

export default function BoardsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams();

  const { tasks } = useTasks();
  const { id: workspaceId, name: workspaceName } = useWorkspace();
  const { boards: remoteBoards, columnsByBoard, ready: boardsReady } = useBoards();
  const { notes: remoteNotes, ready: notesReady } = useNotes();
  const [view, setView] = useState(params.boardId ? 'kanban' : 'list');
  const [query, setQuery] = useState('');
  const [urgentOnly, setUrgentOnly] = useState(false);
  const [boardEditorOpen, setBoardEditorOpen] = useState(false);
  const [boardNameDraft, setBoardNameDraft] = useState('');
  const [columnNameDraft, setColumnNameDraft] = useState('');
  const [boardBusy, setBoardBusy] = useState(false);
  const [boardError, setBoardError] = useState('');
  const [confirmBoardDelete, setConfirmBoardDelete] = useState(false);

  const loadingWorkspaceData = Boolean(workspaceId) && !(boardsReady && notesReady);

  // Boards and notes live in their own stores now, so an edit made on another
  // device arrives through the sync change feed without this screen refetching.
  useEffect(() => {
    if (!workspaceId) return;
    void hydrateBoards();
    void hydrateNotes();
  }, [workspaceId]);

  const activeBoard = useMemo(() => {
    const requested = typeof params.boardId === 'string' ? params.boardId : null;
    return remoteBoards.find((board) => board.id === requested) ||
      remoteBoards.find((board) => board.kind === 'kanban') ||
      null;
  }, [params.boardId, remoteBoards]);

  const remoteColumns = useMemo(() => {
    const boardId = activeBoard?.id;
    return boardId ? columnsByBoard[boardId] || [] : [];
  }, [activeBoard, columnsByBoard]);

  useEffect(() => {
    if (!workspaceId || !activeBoard?.id) return;
    void loadBoardColumns(activeBoard.id);
  }, [workspaceId, activeBoard?.id]);

  const boardTasks = useMemo(() => {
    const needle = query.trim().toLowerCase();

    return tasks.filter((task) => {
      if (task.kind === 'break' || task.kind === 'wrap') return false;
      if (urgentOnly && task.priority !== 'urgent') return false;
      if (!needle) return true;
      return `${task.title} ${task.description || ''} ${task.workspace || ''}`
        .toLowerCase()
        .includes(needle);
    });
  }, [tasks, query, urgentOnly]);

  const openTask = (task) =>
    router.push({ pathname: '/task-focus', params: { id: task.id } });

  const moveTaskToColumn = (task, column) => {
    if (!column) return;
    if (activeBoard?.id && column.id) {
      updateTask(task.id, { boardId: activeBoard.id, columnId: column.id });
      return;
    }
    const status = column.statuses?.[0];
    if (status) updateTask(task.id, { status });
  };

  const moveTaskToQuadrant = (task, key) => {
    updateTask(task.id, {
      metadata: { ...(task.metadata || {}), eisenhower_quadrant: key },
    });
  };

  // Boards are the only workspace object without a management surface; a board
  // created from the API could never be renamed or removed from the app.
  const canManageBoard = Boolean(workspaceId && activeBoard?.id);

  const openBoardEditor = () => {
    if (!canManageBoard) return;

    setBoardNameDraft(activeBoard.title || activeBoard.name || '');
    setBoardError('');
    setConfirmBoardDelete(false);
    setBoardEditorOpen(true);
  };

  const renameActiveBoard = async () => {
    const name = boardNameDraft.trim();
    if (!name || !workspaceId || !activeBoard?.id || boardBusy) return;

    if (name === (activeBoard.title || activeBoard.name)) {
      setBoardEditorOpen(false);
      return;
    }

    setBoardBusy(true);
    setBoardError('');

    const result = await renameBoard(activeBoard.id, name);

    if (result?.ok === false) {
      setBoardError(result.message || 'Unable to rename this board.');
    } else {
      setBoardEditorOpen(false);
    }

    setBoardBusy(false);
  };

  const addBoardColumn = async () => {
    const name = columnNameDraft.trim();
    if (!name || !workspaceId || !activeBoard?.id || boardBusy) return;
    setBoardBusy(true);
    setBoardError('');

    const result = await addColumnToBoard(activeBoard.id, {
      title: name,
      position: remoteColumns.length,
    });

    if (result?.ok === false) {
      setBoardError(result.message || 'Unable to add this column.');
    } else {
      setColumnNameDraft('');
    }

    setBoardBusy(false);
  };

  const removeActiveBoard = async () => {
    if (!workspaceId || !activeBoard?.id || boardBusy) return;

    if (!confirmBoardDelete) {
      setConfirmBoardDelete(true);
      return;
    }

    setBoardBusy(true);
    setBoardError('');

    const result = await archiveBoard(activeBoard.id);

    if (result?.ok === false) {
      setBoardError(result.message || 'Unable to delete this board.');
    } else {
      setBoardEditorOpen(false);
      setConfirmBoardDelete(false);
      setView('list');
    }

    setBoardBusy(false);
  };

  return (
    <ScreenFade style={styles.root}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: insets.top + 10,
            paddingBottom: 208 + insets.bottom,
          },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <WarmHeader
          workspace={workspaceName}
          onSearch={() => router.push('/search')}
        />

        <View style={styles.titleRow}>
          <View>
            <Text style={styles.title}>Boards</Text>
            <Text style={styles.subtitle}>
              {boardTasks.length} cards in this workspace
            </Text>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Toggle urgent filter"
            accessibilityState={{ selected: urgentOnly }}
            onPress={() => setUrgentOnly((prev) => !prev)}
            style={({ pressed }) => [
              styles.filterBtn,
              urgentOnly && styles.filterBtnActive,
              pressed && styles.pressed,
            ]}
          >
            <Text
              style={[
                styles.filterGlyph,
                urgentOnly && styles.filterGlyphActive,
              ]}
            >
              ☰
            </Text>
          </Pressable>

          {canManageBoard ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Manage this board"
              accessibilityState={{ expanded: boardEditorOpen }}
              onPress={() =>
                boardEditorOpen
                  ? setBoardEditorOpen(false)
                  : openBoardEditor()
              }
              style={({ pressed }) => [
                styles.filterBtn,
                boardEditorOpen && styles.filterBtnActive,
                pressed && styles.pressed,
              ]}
            >
              <Text
                style={[
                  styles.filterGlyph,
                  boardEditorOpen && styles.filterGlyphActive,
                ]}
              >
                ⋯
              </Text>
            </Pressable>
          ) : null}
        </View>

        {boardEditorOpen && canManageBoard ? (
          <View style={styles.boardEditor}>
            <Text style={styles.boardEditorTitle}>Board settings</Text>
            <TextInput
              accessibilityLabel="Board name"
              value={boardNameDraft}
              onChangeText={(value) => {
                setBoardNameDraft(value);
                if (boardError) setBoardError('');
              }}
              placeholder="Board name"
              placeholderTextColor={colors.secondary}
              maxLength={80}
              style={styles.boardNameInput}
            />
            <Text style={styles.boardHint}>Add a stage to customize this board.</Text>
            <View style={styles.columnAddRow}>
              <TextInput
                accessibilityLabel="New board column name"
                value={columnNameDraft}
                onChangeText={setColumnNameDraft}
                placeholder="Column name"
                placeholderTextColor={colors.secondary}
                maxLength={50}
                style={[styles.boardNameInput, styles.columnNameInput]}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Add board column"
                disabled={boardBusy || !columnNameDraft.trim()}
                onPress={addBoardColumn}
                style={({ pressed }) => [styles.boardSaveBtn, (boardBusy || !columnNameDraft.trim()) && styles.boardBtnDisabled, pressed && styles.pressed]}
              >
                <Text style={styles.boardSaveText}>Add column</Text>
              </Pressable>
            </View>

            {boardError ? (
              <Text style={styles.boardError}>{boardError}</Text>
            ) : null}

            <View style={styles.boardEditorActions}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Save board name"
                accessibilityState={{ disabled: boardBusy }}
                disabled={boardBusy || !boardNameDraft.trim()}
                onPress={renameActiveBoard}
                style={({ pressed }) => [
                  styles.boardSaveBtn,
                  (boardBusy || !boardNameDraft.trim()) &&
                    styles.boardBtnDisabled,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.boardSaveText}>
                  {boardBusy ? 'Saving…' : 'Rename'}
                </Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  confirmBoardDelete ? 'Confirm delete board' : 'Delete board'
                }
                disabled={boardBusy}
                onPress={removeActiveBoard}
                style={({ pressed }) => [
                  styles.boardDeleteBtn,
                  confirmBoardDelete && styles.boardDeleteBtnArmed,
                  pressed && styles.pressed,
                ]}
              >
                <Text
                  style={[
                    styles.boardDeleteText,
                    confirmBoardDelete && styles.boardDeleteTextArmed,
                  ]}
                >
                  {confirmBoardDelete ? 'Tap again to delete' : 'Delete board'}
                </Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close board settings"
                onPress={() => setBoardEditorOpen(false)}
                style={({ pressed }) => [
                  styles.boardCloseBtn,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.boardCloseText}>Close</Text>
              </Pressable>
            </View>

            <Text style={styles.boardHint}>
              Deleting archives this board. Its cards stay in the workspace and
              remain in List view.
            </Text>
          </View>
        ) : null}

        <View style={styles.searchBar}>
          <Text style={styles.searchGlyph}>⌕</Text>
          <TextInput
            accessibilityLabel="Search cards"
            value={query}
            onChangeText={setQuery}
            placeholder="Search cards, tags, or notes…"
            placeholderTextColor={colors.secondary}
            style={styles.searchInput}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Urgent filter"
            onPress={() => setUrgentOnly((prev) => !prev)}
            style={({ pressed }) => [
              styles.searchFilter,
              urgentOnly && styles.searchFilterActive,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.searchFilterText}>
              {urgentOnly ? 'Urgent' : 'Filter'}
            </Text>
          </Pressable>
        </View>

        <View style={styles.segmented}>
          {VIEWS.map((item) => {
            const active = item.key === view;
            return (
              <Pressable
                key={item.key}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                onPress={() => setView(item.key)}
                style={({ pressed }) => [
                  styles.segment,
                  active && styles.segmentActive,
                  pressed && styles.pressed,
                ]}
              >
                <Text
                  style={[
                    styles.segmentGlyph,
                    active && styles.segmentGlyphActive,
                  ]}
                >
                  {item.glyph}
                </Text>
                <Text
                  style={[
                    styles.segmentText,
                    active && styles.segmentTextActive,
                  ]}
                  numberOfLines={1}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {view === 'kanban' ? (
          <KanbanView
            tasks={activeBoard ? boardTasks.filter((task) => !task.boardId || task.boardId === activeBoard.id) : boardTasks}
            board={activeBoard}
            columns={activeBoard?.id ? remoteColumns : []}
            onOpenTask={openTask}
            onEditTask={(task) =>
              router.push({ pathname: '/task-edit', params: { id: task.id } })
            }
            onMoveTask={moveTaskToColumn}
            onAddToBoard={(task) => moveTaskToColumn(task, remoteColumns[0])}
          />
        ) : null}

        {view === 'eisenhower' ? (
          <EisenhowerView
            tasks={boardTasks}
            onOpenTask={openTask}
            onEditTask={(task) =>
              router.push({ pathname: '/task-edit', params: { id: task.id } })
            }
            onMoveTask={moveTaskToQuadrant}
          />
        ) : null}

        {view === 'list' ? (
          <ListView
            tasks={boardTasks}
            remoteBoards={remoteBoards}
            remoteNotes={remoteNotes}
            loading={loadingWorkspaceData}
            onOpenNote={(noteId) =>
              router.push({ pathname: '/note-editor', params: { id: noteId } })
            }
            onOpenTask={openTask}
            onNewCard={() => router.push('/quick-add')}
            onNewNote={() => router.push('/note-editor')}
            onOpenBoard={(board) => {
              setView('kanban');
              router.setParams({ boardId: board.id });
            }}
          />
        ) : null}
      </ScrollView>

      <View
        style={[
          styles.bottomWrap,
          { paddingBottom: Math.max(insets.bottom, 12) },
        ]}
        pointerEvents="box-none"
      >
        <WarmBottomBar active="Boards" />
      </View>
    </ScreenFade>
  );
}

/* ----------------------------------------------------------------- Kanban */

function KanbanView({ tasks, board, columns: remoteColumns, onOpenTask, onEditTask, onMoveTask, onAddToBoard }) {
  const columns = remoteColumns.length > 0
    ? remoteColumns.map((column, columnIndex) => ({
      ...column,
      key: column.id,
      label: column.title || column.name || 'Untitled column',
      hint: 'Long press and drag cards to move',
      items: tasks.filter((task) => task.columnId === column.id || (!task.columnId && columnIndex === 0)),
    }))
    : groupByColumn(tasks);

  if (board && remoteColumns.length === 0) {
    return (
      <View style={styles.emptyBoard}>
        <Text style={styles.emptyBoardTitle}>{board.title}</Text>
        <Text style={styles.emptyBoardText}>
        This board has no columns yet. Open board settings above to add a stage.
        </Text>
      </View>
    );
  }

  return (
    <View>
      <View style={styles.kanbanSummary}>
        <Text style={styles.kanbanSummaryTitle} numberOfLines={1}>
          {board ? board.title || board.name || 'Board' : 'This week'}
        </Text>
        <Text style={styles.kanbanSummaryMeta}>
          {tasks.length} card{tasks.length === 1 ? '' : 's'} · hold a card to move
        </Text>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.kanban}
      >
      {columns.map((column) => (
        <View key={column.key} style={styles.column}>
          <View style={styles.columnHeader}>
            <View style={styles.columnTitleRow}>
              <Text style={styles.columnTitle}>{column.label}</Text>
              <View style={styles.columnCount}>
                <Text style={styles.columnCountText}>{column.items.length}</Text>
              </View>
            </View>
            <Text style={styles.columnHint} numberOfLines={1}>
              {column.hint}
            </Text>
          </View>

          {column.items.length === 0 ? (
            <View style={styles.columnEmpty}>
              <Text style={styles.columnEmptyText}>Drop a task here</Text>
            </View>
          ) : (
            column.items.map((task) => {
              const currentIndex = remoteColumns.findIndex((item) => item.id === column.id);
              const fallbackIndex = columns.findIndex((item) => item.key === column.key);
              const nextColumn = columns[fallbackIndex + 1];
              return (
                <DraggableTask
                  key={task.id}
                  onDrop={(deltaX) => {
                    const index = remoteColumns.length > 0 ? currentIndex : fallbackIndex;
                    const destination = columns[Math.max(0, Math.min(columns.length - 1, index + Math.round(deltaX / 252)))];
                    if (destination && (destination.key !== column.key || task.boardId !== board?.id)) {
                      onMoveTask(task, destination);
                    }
                  }}
                >
                  <KanbanCard
                    task={task}
                    onPress={() => onOpenTask(task)}
                    onEdit={() => onEditTask(task)}
                    nextColumn={nextColumn}
                    onMove={() => nextColumn && onMoveTask(task, nextColumn)}
                    onAddToBoard={() => onAddToBoard(task)}
                    showAddToBoard={Boolean(board?.id && task.boardId !== board.id)}
                  />
                </DraggableTask>
              );
            })
          )}
        </View>
      ))}
      </ScrollView>
    </View>
  );
}

function KanbanCard({ task, onPress, onEdit, nextColumn, onMove, onAddToBoard, showAddToBoard }) {
  const urgent = task.priority === 'urgent';
  const done = isDoneStatus(task.status);

  return (
    <View style={styles.kanbanCard}>
      <View style={styles.kanbanTop}>
        <View
          style={[
            styles.priorityDot,
            urgent && styles.priorityDotUrgent,
            done && styles.priorityDotDone,
          ]}
        />
        <Text style={styles.kanbanTime}>{task.startLabel}</Text>
        <View style={styles.priorityPill}>
          <Text style={styles.priorityPillText}>
            {PRIORITY_LABEL[task.priority] || 'P2'}
          </Text>
        </View>
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Open ${task.title}`}
        onPress={onPress}
        style={({ pressed }) => pressed && styles.pressed}
      >
        <Text
          style={[styles.kanbanTitle, done && styles.doneText]}
          numberOfLines={3}
        >
          {task.title}
        </Text>
      </Pressable>

      <Text style={styles.kanbanMeta} numberOfLines={1}>
        {task.workspace} · {task.meta}
      </Text>
      <View style={styles.cardActions}>
        {showAddToBoard ? (
          <Pressable accessibilityRole="button" accessibilityLabel={`Add ${task.title} to this board`} onPress={onAddToBoard} style={styles.cardAction}>
            <Text style={styles.cardActionText}>Add to board</Text>
          </Pressable>
        ) : null}
        <Pressable accessibilityRole="button" accessibilityLabel={`Edit ${task.title}`} onPress={onEdit} style={styles.cardAction}>
          <Text style={styles.cardActionText}>Edit</Text>
        </Pressable>
        {nextColumn ? (
          <Pressable accessibilityRole="button" accessibilityLabel={`Move ${task.title} to ${nextColumn.label || nextColumn.title || nextColumn.name || nextColumn.key}`} onPress={onMove} style={styles.cardAction}>
            <Text style={styles.cardActionText}>Move</Text>
          </Pressable>
        ) : null}
        <Text style={styles.dragHint}>Hold to move</Text>
      </View>
    </View>
  );
}

/* ------------------------------------------------------------- Eisenhower */

function EisenhowerView({ tasks, onOpenTask, onEditTask, onMoveTask }) {
  const quadrants = quadrantsFor(tasks, TODAY_ORDINAL);
  const [movingId, setMovingId] = useState(null);

  return (
    <View style={styles.matrix}>
      {quadrants.map((quadrant, index) => (
        <View
          key={quadrant.key}
          style={[
            styles.quadrant,
            index === 0 && styles.quadrantUrgent,
            index === 1 && styles.quadrantSchedule,
            index === 2 && styles.quadrantClosed,
            index === 3 && styles.quadrantLater,
          ]}
        >
          <View style={styles.quadrantTop}>
            <Text style={styles.quadrantLabel}>{quadrant.label}</Text>
            <View style={styles.quadrantCount}>
              <Text style={styles.quadrantCountText}>
                {quadrant.items.length}
              </Text>
            </View>
          </View>
          <Text style={styles.quadrantHint}>{quadrant.hint}</Text>

          <View style={styles.quadrantItems}>
            {quadrant.items.map((task) => {
              const moving = movingId === task.id;

              return (
                <View key={task.id} style={styles.quadrantItem}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={task.title}
                    onPress={() => onOpenTask(task)}
                  >
                    <Text style={styles.quadrantItemText} numberOfLines={2}>
                      {task.title}
                    </Text>
                  </Pressable>

                  <View style={styles.quadrantActions}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Move ${task.title} to another quadrant`}
                      accessibilityState={{ expanded: moving }}
                      onPress={() => setMovingId(moving ? null : task.id)}
                      style={({ pressed }) => [
                        styles.quadrantAction,
                        pressed && styles.pressed,
                      ]}
                    >
                      <Ionicons
                        name="swap-horizontal"
                        size={12}
                        color={colors.primary}
                      />
                      <Text style={styles.cardActionText}>Move</Text>
                    </Pressable>

                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Edit ${task.title}`}
                      onPress={() => onEditTask(task)}
                      style={({ pressed }) => [
                        styles.quadrantAction,
                        pressed && styles.pressed,
                      ]}
                    >
                      <Text style={styles.cardActionText}>Edit</Text>
                    </Pressable>
                  </View>

                  {moving ? (
                    <View style={styles.quadrantMoveRow}>
                      {quadrants
                        .filter((item) => item.key !== quadrant.key)
                        .map((item) => (
                          <Pressable
                            key={item.key}
                            accessibilityRole="button"
                            accessibilityLabel={`Move to ${item.label}`}
                            onPress={() => {
                              onMoveTask(task, item.key);
                              setMovingId(null);
                            }}
                            style={({ pressed }) => [
                              styles.quadrantMoveChip,
                              pressed && styles.pressed,
                            ]}
                          >
                            <Text style={styles.quadrantMoveText}>
                              {item.label}
                            </Text>
                          </Pressable>
                        ))}
                    </View>
                  ) : null}
                </View>
              );
            })}

            {quadrant.items.length === 0 ? (
              <Text style={styles.quadrantEmpty}>Nothing here</Text>
            ) : null}
          </View>
        </View>
      ))}
    </View>
  );
}

/* --------------------------------------------------------- List & Notes */

function ListView({ tasks, remoteBoards = [], remoteNotes = [], loading, onOpenNote, onOpenTask, onNewCard, onNewNote, onOpenBoard }) {
  const prioritized = prioritizedTasks(tasks).slice(0, 6);
  const openTasks = tasks.filter((task) => !isDoneStatus(task.status)).length;
  const urgentTasks = tasks.filter((task) => task.priority === 'urgent').length;

  return (
    <View style={styles.listWrap}>
      <View style={styles.canvasCard}>
        <View style={styles.canvasTop}>
          <View style={styles.canvasIcon}>
            <Text style={styles.canvasGlyph}>▤</Text>
          </View>
          <View style={styles.canvasCopy}>
            <Text style={styles.canvasTitle}>Workspace overview</Text>
            <Text style={styles.canvasMeta}>
              {loading
                ? 'Refreshing workspace…'
                : `${remoteBoards.length} board${remoteBoards.length === 1 ? '' : 's'} · ${remoteNotes.length} note${remoteNotes.length === 1 ? '' : 's'} · ${tasks.length} task${tasks.length === 1 ? '' : 's'}`}
            </Text>
          </View>
        </View>

        <View style={styles.canvasTiles}>
          {[
            { label: `${openTasks} open`, tone: '#ffd9a8' },
            { label: `${urgentTasks} urgent`, tone: '#ffe8c7' },
            { label: `${remoteNotes.length} notes`, tone: '#f4d3c4' },
          ].map((tile, index) => (
            <View
              key={tile.label}
              style={[styles.canvasTile, { backgroundColor: tile.tone }]}
            >
              <Text style={styles.canvasTileKicker}>
                {index === 0 ? 'TASKS' : index === 1 ? 'PRIORITY' : 'NOTES'}
              </Text>
              <Text style={styles.canvasTileTitle}>{tile.label}</Text>
            </View>
          ))}
        </View>

        <View style={styles.overviewBoards}>
          {remoteBoards.length === 0 ? (
            <Text style={styles.canvasCaption}>
              No boards yet — use the board menu above to create one.
            </Text>
          ) : (
            remoteBoards.slice(0, 4).map((board) => (
              <Pressable
                key={board.id}
                accessibilityRole="button"
                accessibilityLabel={`Open board ${board.title || board.name || 'Untitled board'}`}
                onPress={() => onOpenBoard?.(board)}
                style={({ pressed }) => [
                  styles.overviewBoardRow,
                  pressed && styles.pressed,
                ]}
              >
                <View style={styles.overviewBoardDot} />
                <Text style={styles.overviewBoardName} numberOfLines={1}>
                  {board.title || board.name || 'Untitled board'}
                </Text>
                <Text style={styles.overviewBoardMeta}>
                  {board.kind || 'board'}
                </Text>
              </Pressable>
            ))
          )}
        </View>
      </View>

      <View style={styles.notesCard}>
        <View style={styles.memoHeader}>
          <Text style={styles.memoLabel}>WORKSPACE NOTES</Text>
          <Text style={styles.memoTime}>tap to edit</Text>
        </View>

        {remoteNotes.length === 0 ? (
          <Text style={styles.memoBody}>
            {loading
              ? 'Loading notes…'
              : 'No notes yet. Capture decisions, research, and meeting context.'}
          </Text>
        ) : (
          remoteNotes.map((note) => {
            const preview = String(note.content || '')
              .replace(/\s+/g, ' ')
              .trim();

            return (
              <Pressable
                key={note.id}
                accessibilityRole="button"
                accessibilityLabel={`Edit note ${note.title || 'Untitled note'}`}
                onPress={() => onOpenNote(note.id)}
                style={({ pressed }) => [
                  styles.noteRow,
                  pressed && styles.pressed,
                ]}
              >
                <View style={styles.noteIcon}>
                  <Ionicons
                    name="document-text-outline"
                    size={15}
                    color={colors.primary}
                  />
                </View>
                <View style={styles.noteCopy}>
                  <Text style={styles.noteTitle} numberOfLines={1}>
                    {note.title || 'Untitled note'}
                  </Text>
                  <Text style={styles.notePreview} numberOfLines={1}>
                    {preview || 'Empty note — tap to write.'}
                  </Text>
                </View>
                <Ionicons
                  name="create-outline"
                  size={15}
                  color={colors.secondary}
                />
              </Pressable>
            );
          })
        )}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Create a workspace note"
          onPress={onNewNote}
          style={({ pressed }) => [
            styles.newNoteButton,
            pressed && styles.pressed,
          ]}
        >
          <Text style={styles.newNoteButtonText}>+ New note</Text>
        </Pressable>
      </View>

      <View style={styles.listHeader}>
        <Text style={styles.listTitle}>Prioritized Tasks</Text>
        <Text style={styles.listSort}>Sorted by Urgency</Text>
      </View>

      {prioritized.length === 0 ? (
        <View style={styles.listEmpty}>
          <MoonGlyph size={18} />
          <Text style={styles.listEmptyText}>No cards match this search</Text>
        </View>
      ) : (
        prioritized.map((task) => {
          const done = isDoneStatus(task.status);
          return (
            <Pressable
              key={task.id}
              accessibilityRole="button"
              accessibilityLabel={task.title}
              onPress={() => onOpenTask(task)}
              style={({ pressed }) => [
                styles.taskRow,
                pressed && styles.cardPressed,
              ]}
            >
              <View style={[styles.taskCheck, done && styles.taskCheckDone]}>
                {done ? <CheckGlyph color={colors.emerald} size={11} /> : null}
              </View>

              <View style={styles.taskCopy}>
                <Text
                  style={[styles.taskTitle, done && styles.doneText]}
                  numberOfLines={1}
                >
                  {task.title}
                </Text>
                <Text style={styles.taskMeta} numberOfLines={1}>
                  {task.startLabel} · {task.workspace}
                </Text>
              </View>

              <View
                style={[
                  styles.taskPriority,
                  task.priority === 'urgent' && styles.taskPriorityUrgent,
                ]}
              >
                <Text
                  style={[
                    styles.taskPriorityText,
                    task.priority === 'urgent' && styles.taskPriorityTextUrgent,
                  ]}
                >
                  {PRIORITY_LABEL[task.priority] || 'P2'}
                </Text>
              </View>
            </Pressable>
          );
        })
      )}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="New card"
        onPress={onNewCard}
        style={({ pressed }) => [
          styles.newCard,
          pressed && styles.btnPressed,
        ]}
      >
        <Text style={styles.newCardPlus}>+</Text>
        <Text style={styles.newCardText}>New Card</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.surface,
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: spacing.xl,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.lg,
  },
  title: {
    ...type.headlineMobile,
    fontSize: 22,
    lineHeight: 28,
  },
  subtitle: {
    ...type.bodySm,
    fontSize: 11,
    marginTop: 2,
  },
  inlineError: {
    ...type.bodySm,
    fontSize: 11,
    lineHeight: 16,
    color: '#ba1a1a',
    marginBottom: spacing.lg,
  },
  filterBtn: {
    width: 40,
    height: 40,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineFaint,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.chip,
  },
  filterBtnActive: {
    backgroundColor: colors.inverseSurface,
    borderColor: colors.inverseSurface,
  },
  filterGlyph: {
    fontSize: 15,
    color: colors.onSurface,
  },
  filterGlyphActive: {
    color: colors.white,
  },
  boardEditor: {
    gap: spacing.sm,
    padding: spacing.lg,
    borderRadius: radii.xl,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
    marginBottom: spacing.sm,
    ...shadows.chip,
  },
  boardEditorTitle: {
    ...type.labelLg,
    fontSize: 12,
    color: colors.onSurface,
  },
  boardNameInput: {
    minHeight: 44,
    paddingHorizontal: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceContainerLow,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
    ...type.bodyMd,
    color: colors.onSurface,
  },
  boardHint: {
    ...type.bodySm,
    fontSize: 9.5,
    lineHeight: 14,
    color: colors.secondary,
  },
  columnAddRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  columnNameInput: {
    flex: 1,
  },
  cardActions: {
    marginTop: spacing.xs,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardAction: {
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  cardActionText: {
    ...type.labelSm,
    color: colors.primary,
  },
  dragHint: {
    ...type.bodySm,
    color: colors.secondary,
  },
  boardError: {
    ...type.bodySm,
    fontSize: 10.5,
    color: '#ba1a1a',
  },
  boardEditorActions: {
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'center',
  },
  boardSaveBtn: {
    minHeight: 38,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primaryContainer,
  },
  boardSaveText: {
    ...type.labelMd,
    fontSize: 10.5,
    color: colors.onPrimaryFixed,
  },
  boardBtnDisabled: {
    opacity: 0.5,
  },
  boardDeleteBtn: {
    minHeight: 38,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff1f0',
  },
  boardDeleteBtnArmed: {
    backgroundColor: '#ba1a1a',
  },
  boardDeleteText: {
    ...type.labelMd,
    fontSize: 10.5,
    color: '#ba1a1a',
  },
  boardDeleteTextArmed: {
    color: colors.white,
  },
  boardCloseBtn: {
    minHeight: 38,
    paddingHorizontal: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boardCloseText: {
    ...type.labelMd,
    fontSize: 10.5,
    color: colors.secondary,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingLeft: spacing.lg,
    paddingRight: spacing.xs,
    paddingVertical: spacing.xs,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineFaint,
    marginBottom: spacing.lg,
    ...shadows.chip,
  },
  searchGlyph: {
    fontSize: 17,
    color: colors.secondary,
  },
  searchInput: {
    flex: 1,
    ...type.bodySm,
    fontSize: 12.5,
    color: colors.onSurface,
    paddingVertical: 8,
  },
  searchFilter: {
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainer,
  },
  searchFilterActive: {
    backgroundColor: colors.primaryContainer,
  },
  searchFilterText: {
    ...type.labelMd,
    fontSize: 10.5,
    color: colors.onSurface,
  },
  segmented: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 4,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainerLow,
    marginBottom: spacing.xl,
  },
  segment: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 10,
    borderRadius: radii.pill,
  },
  segmentActive: {
    backgroundColor: colors.inverseSurface,
    ...shadows.chip,
  },
  segmentGlyph: {
    fontSize: 12,
    color: colors.secondary,
  },
  segmentGlyphActive: {
    color: colors.white,
  },
  segmentText: {
    ...type.labelMd,
    fontSize: 11,
    color: colors.secondary,
  },
  segmentTextActive: {
    color: colors.white,
  },

  /* Kanban */
  kanban: {
    gap: spacing.md,
    paddingRight: spacing.xl,
    paddingBottom: spacing.sm,
  },
  emptyBoard: {
    padding: spacing.xl,
    borderRadius: radii.xl,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
    gap: spacing.xs,
  },
  emptyBoardTitle: {
    ...type.headlineSm,
    fontSize: 16,
  },
  emptyBoardText: {
    ...type.bodySm,
    fontSize: 11.5,
    lineHeight: 17,
    color: colors.secondary,
  },
  column: {
    width: 236,
    gap: spacing.sm,
  },
  columnHeader: {
    paddingHorizontal: 2,
    marginBottom: 2,
  },
  columnTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  columnTitle: {
    ...type.labelLg,
    fontSize: 13,
  },
  columnCount: {
    minWidth: 20,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainer,
    alignItems: 'center',
  },
  columnCountText: {
    ...type.labelSm,
    fontSize: 9.5,
    color: colors.onSecondaryContainer,
  },
  columnHint: {
    ...type.bodySm,
    fontSize: 10,
    marginTop: 2,
  },
  columnEmpty: {
    paddingVertical: spacing.xl,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.outlineFaint,
    alignItems: 'center',
  },
  columnEmptyText: {
    ...type.bodySm,
    fontSize: 10.5,
  },
  kanbanCard: {
    padding: spacing.md,
    borderRadius: radii.lg,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
    gap: 6,
    ...shadows.chip,
  },
  kanbanTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  priorityDot: {
    width: 7,
    height: 7,
    borderRadius: radii.pill,
    backgroundColor: colors.primaryContainer,
  },
  priorityDotUrgent: {
    backgroundColor: '#ef4444',
  },
  priorityDotDone: {
    backgroundColor: colors.emerald,
  },
  kanbanTime: {
    ...type.labelSm,
    fontSize: 9,
    color: colors.secondary,
    flex: 1,
  },
  priorityPill: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainer,
  },
  priorityPillText: {
    ...type.labelSm,
    fontSize: 8.5,
    color: colors.onSecondaryContainer,
  },
  kanbanTitle: {
    ...type.labelLg,
    fontSize: 12.5,
    lineHeight: 17,
  },
  kanbanMeta: {
    ...type.bodySm,
    fontSize: 9.5,
    color: colors.secondary,
  },
  moveBtn: {
    alignSelf: 'flex-start',
    marginTop: spacing.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainer,
  },
  moveBtnText: {
    ...type.labelSm,
    fontSize: 9.5,
    color: colors.primary,
  },

  /* Eisenhower */
  matrix: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  quadrant: {
    width: '47.7%',
    minHeight: 158,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
    padding: spacing.md,
    gap: 2,
  },
  quadrantUrgent: {
    backgroundColor: '#fff4e3',
  },
  quadrantSchedule: {
    backgroundColor: '#eef7f2',
  },
  quadrantClosed: {
    backgroundColor: colors.surfaceContainerLow,
  },
  quadrantLater: {
    backgroundColor: colors.surfaceContainerLowest,
  },
  quadrantLabel: {
    ...type.labelLg,
    fontSize: 12,
  },
  quadrantHint: {
    ...type.bodySm,
    fontSize: 9.5,
  },
  quadrantItems: {
    marginTop: spacing.sm,
    gap: 5,
  },
  quadrantItem: {
    paddingVertical: 6,
    paddingHorizontal: spacing.sm,
    borderRadius: radii.sm,
    backgroundColor: 'rgba(255,255,255,0.72)',
  },
  quadrantItemText: {
    ...type.labelMd,
    fontSize: 10.5,
    lineHeight: 14,
    color: colors.onSurface,
  },
  quadrantEmpty: {
    ...type.bodySm,
    fontSize: 10,
    color: colors.secondary,
  },
  quadrantTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
  },
  quadrantCount: {
    minWidth: 20,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255,255,255,0.75)',
    alignItems: 'center',
  },
  quadrantCountText: {
    ...type.labelSm,
    fontSize: 8.5,
    color: colors.onSurface,
  },
  quadrantActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: 4,
  },
  quadrantAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingVertical: 2,
  },
  quadrantMoveRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    marginTop: 6,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: colors.hairline,
  },
  quadrantMoveChip: {
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
  },
  quadrantMoveText: {
    ...type.labelSm,
    fontSize: 8,
    letterSpacing: 0,
    color: colors.onSurface,
  },
  quadrantMore: {
    ...type.labelSm,
    fontSize: 9,
    color: colors.secondary,
  },

  /* List */
  listWrap: {
    gap: spacing.lg,
  },
  canvasCard: {
    borderRadius: radii.xl,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
    padding: spacing.lg,
    gap: spacing.md,
    ...shadows.card,
  },
  canvasTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  canvasIcon: {
    width: 30,
    height: 30,
    borderRadius: radii.sm,
    backgroundColor: colors.primaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  canvasGlyph: {
    fontSize: 14,
    color: colors.onPrimaryFixed,
  },
  canvasCopy: {
    flex: 1,
  },
  canvasTitle: {
    ...type.labelLg,
    fontSize: 12.5,
  },
  canvasMeta: {
    ...type.bodySm,
    fontSize: 9.5,
  },
  canvasTiles: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  canvasTile: {
    flex: 1,
    height: 74,
    borderRadius: radii.md,
    padding: spacing.sm,
    justifyContent: 'space-between',
  },
  canvasTileKicker: {
    ...type.labelSm,
    fontSize: 7,
    color: 'rgba(42,23,0,0.5)',
  },
  canvasTileTitle: {
    ...type.labelLg,
    fontSize: 11,
    color: 'rgba(42,23,0,0.8)',
  },
  canvasCaption: {
    ...type.labelLg,
    fontSize: 12,
    lineHeight: 16,
  },
  memoCard: {
    borderRadius: radii.xl,
    backgroundColor: '#fdf3e4',
    borderWidth: 1,
    borderColor: '#f2dfc0',
    padding: spacing.lg,
    gap: spacing.sm,
    ...shadows.chip,
  },
  memoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  memoLabel: {
    ...type.labelSm,
    fontSize: 9,
    letterSpacing: 0.8,
    color: '#8a5a00',
  },
  memoTime: {
    ...type.labelSm,
    fontSize: 9,
    color: '#8a5a00',
  },
  memoTitle: {
    ...type.headlineSm,
    fontSize: 16,
  },
  memoBody: {
    ...type.bodySm,
    fontSize: 11.5,
    lineHeight: 16,
    color: colors.onSecondaryContainer,
  },
  memoList: {
    gap: 8,
    paddingVertical: 4,
  },
  memoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  checkbox: {
    width: 18,
    height: 18,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: '#c9a86a',
    backgroundColor: 'rgba(255,255,255,0.7)',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  checkboxDone: {
    backgroundColor: colors.primaryContainer,
    borderColor: colors.primaryContainer,
  },
  memoRowText: {
    flex: 1,
    ...type.bodySm,
    fontSize: 11.5,
    lineHeight: 16,
    color: colors.onSurface,
  },
  memoRowDone: {
    textDecorationLine: 'line-through',
    color: colors.secondary,
  },
  memoFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.xs,
  },
  newNoteButton: {
    alignSelf: 'flex-start',
    marginTop: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: radii.pill,
    backgroundColor: colors.amberSoft,
  },
  newNoteButtonText: {
    ...type.labelMd,
    fontSize: 10.5,
    color: colors.primary,
  },
  memoTags: {
    flexDirection: 'row',
    gap: 6,
  },
  memoTag: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255,255,255,0.8)',
  },
  memoTagText: {
    ...type.labelSm,
    fontSize: 9,
    color: '#8a5a00',
  },
  memoExpand: {
    ...type.labelMd,
    fontSize: 11,
    color: colors.primary,
  },
  overviewBoards: {
    gap: 6,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.hairline,
  },
  overviewBoardRow: {
    minHeight: 34,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.sm,
    borderRadius: radii.sm,
    backgroundColor: colors.surface,
  },
  overviewBoardDot: {
    width: 6,
    height: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.primaryContainer,
  },
  overviewBoardName: {
    ...type.labelMd,
    flex: 1,
    fontSize: 10.5,
    color: colors.onSurface,
  },
  overviewBoardMeta: {
    ...type.labelSm,
    fontSize: 8,
    color: colors.secondary,
    textTransform: 'uppercase',
  },
  notesCard: {
    borderRadius: radii.xl,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
    padding: spacing.lg,
    gap: spacing.sm,
    ...shadows.card,
  },
  noteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 9,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceContainerLow,
  },
  noteIcon: {
    width: 28,
    height: 28,
    borderRadius: radii.pill,
    backgroundColor: colors.amberSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noteCopy: {
    flex: 1,
    minWidth: 0,
  },
  noteTitle: {
    ...type.labelMd,
    fontSize: 11.5,
    color: colors.onSurface,
  },
  notePreview: {
    ...type.bodySm,
    fontSize: 10,
    marginTop: 1,
    color: colors.secondary,
  },
  kanbanSummary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginBottom: spacing.md,
    paddingHorizontal: 2,
  },
  kanbanSummaryTitle: {
    ...type.headlineSm,
    fontSize: 15,
  },
  kanbanSummaryMeta: {
    ...type.bodySm,
    fontSize: 10,
    color: colors.secondary,
  },
  listHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.xs,
  },
  listTitle: {
    ...type.headlineSm,
    fontSize: 16,
  },
  listSort: {
    ...type.labelSm,
    fontSize: 9,
    color: colors.secondary,
  },
  listEmpty: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.lg,
    borderRadius: radii.lg,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineSofter,
  },
  listEmptyText: {
    ...type.bodySm,
    fontSize: 11,
  },
  taskRow: {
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
  taskCheck: {
    width: 24,
    height: 24,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  taskCheckDone: {
    backgroundColor: colors.emeraldSoft,
  },
  taskCopy: {
    flex: 1,
  },
  taskTitle: {
    ...type.labelLg,
    fontSize: 12,
  },
  taskMeta: {
    ...type.bodySm,
    fontSize: 9.5,
    marginTop: 1,
  },
  doneText: {
    textDecorationLine: 'line-through',
    color: colors.secondary,
  },
  taskPriority: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceContainer,
  },
  taskPriorityUrgent: {
    backgroundColor: '#fde2e2',
  },
  taskPriorityText: {
    ...type.labelSm,
    fontSize: 8.5,
    color: colors.onSecondaryContainer,
  },
  taskPriorityTextUrgent: {
    color: '#b91c1c',
  },
  newCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 13,
    borderRadius: radii.pill,
    backgroundColor: colors.primaryContainer,
    marginTop: spacing.xs,
    ...shadows.accent,
  },
  newCardPlus: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.onPrimaryFixed,
  },
  newCardText: {
    ...type.labelLg,
    fontSize: 12,
    color: colors.onPrimaryFixed,
  },
  pressed: {
    opacity: 0.7,
  },
  cardPressed: {
    transform: [{ scale: 0.995 }],
    opacity: 0.95,
  },
  btnPressed: {
    transform: [{ scale: 0.97 }],
  },
  bottomWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.sm,
  },
});
