const { AppError } = require('../middleware/errorHandler');
const { mapDbError, ensureBoardInWorkspace } = require('./db.service');

const BOARD_COLS = 'id, workspace_id, title, description, kind, version, created_by, created_at, updated_at';
const COLUMN_COLS = 'id, workspace_id, board_id, title, position, version, created_at, updated_at';

async function listBoards(userClient, workspaceId) {
  const { data, error } = await userClient
    .from('boards')
    .select(BOARD_COLS)
    .eq('workspace_id', workspaceId)
    .is('deleted_at', null)
    .order('created_at', { ascending: false });
  if (error) throw mapDbError(error, 'Unable to list boards.', 'internal_error');
  return data || [];
}

async function createBoard(userClient, workspaceId, userId, payload) {
  const { data, error } = await userClient
    .from('boards')
    .insert({ workspace_id: workspaceId, created_by: userId, ...payload })
    .select(BOARD_COLS)
    .single();
  if (error) throw mapDbError(error, 'Unable to create board.');
  return data;
}

async function getBoard(userClient, workspaceId, boardId) {
  const { data, error } = await userClient
    .from('boards')
    .select(BOARD_COLS)
    .eq('id', boardId)
    .eq('workspace_id', workspaceId)
    .is('deleted_at', null)
    .maybeSingle();
  if (error) throw mapDbError(error, 'Unable to fetch board.', 'internal_error');
  if (!data) throw new AppError(404, 'not_found', 'Board not found.');
  return data;
}

async function updateBoard(userClient, workspaceId, boardId, updates) {
  const { data, error } = await userClient
    .from('boards')
    .update(updates)
    .eq('id', boardId)
    .eq('workspace_id', workspaceId)
    .is('deleted_at', null)
    .select(BOARD_COLS)
    .maybeSingle();
  if (error) throw mapDbError(error, 'Unable to update board.');
  if (!data) throw new AppError(404, 'not_found', 'Board not found.');
  return data;
}

async function softDeleteBoard(userClient, workspaceId, boardId) {
  const { data, error } = await userClient
    .from('boards')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', boardId)
    .eq('workspace_id', workspaceId)
    .is('deleted_at', null)
    .select('id')
    .maybeSingle();
  if (error) throw mapDbError(error, 'Unable to delete board.');
  if (!data) throw new AppError(404, 'not_found', 'Board not found.');
  return { deleted: true, id: boardId };
}

async function hardDeleteBoard(userClient, workspaceId, boardId) {
  const { data, error } = await userClient
    .from('boards')
    .delete()
    .eq('id', boardId)
    .eq('workspace_id', workspaceId)
    .select('id')
    .maybeSingle();
  if (error) throw mapDbError(error, 'Unable to permanently delete board.');
  if (!data) throw new AppError(404, 'not_found', 'Board not found.');
  return { deleted: true, id: boardId };
}

async function listColumns(userClient, workspaceId, boardId) {
  await ensureBoardInWorkspace(userClient, workspaceId, boardId);
  const { data, error } = await userClient
    .from('board_columns')
    .select(COLUMN_COLS)
    .eq('workspace_id', workspaceId)
    .eq('board_id', boardId)
    .is('deleted_at', null)
    .order('position', { ascending: true })
    .order('created_at', { ascending: true });
  if (error) throw mapDbError(error, 'Unable to list board columns.', 'internal_error');
  return data || [];
}

async function createColumn(userClient, workspaceId, boardId, payload) {
  await ensureBoardInWorkspace(userClient, workspaceId, boardId);
  const { data, error } = await userClient
    .from('board_columns')
    .insert({ workspace_id: workspaceId, board_id: boardId, ...payload })
    .select(COLUMN_COLS)
    .single();
  if (error) throw mapDbError(error, 'Unable to create board column.');
  return data;
}

async function updateColumn(userClient, workspaceId, boardId, columnId, updates) {
  await ensureBoardInWorkspace(userClient, workspaceId, boardId);
  const { data, error } = await userClient
    .from('board_columns')
    .update(updates)
    .eq('id', columnId)
    .eq('board_id', boardId)
    .eq('workspace_id', workspaceId)
    .is('deleted_at', null)
    .select(COLUMN_COLS)
    .maybeSingle();
  if (error) throw mapDbError(error, 'Unable to update board column.');
  if (!data) throw new AppError(404, 'not_found', 'Board column not found.');
  return data;
}

async function softDeleteColumn(userClient, workspaceId, boardId, columnId) {
  await ensureBoardInWorkspace(userClient, workspaceId, boardId);
  const { data, error } = await userClient
    .from('board_columns')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', columnId)
    .eq('board_id', boardId)
    .eq('workspace_id', workspaceId)
    .is('deleted_at', null)
    .select('id')
    .maybeSingle();
  if (error) throw mapDbError(error, 'Unable to delete board column.');
  if (!data) throw new AppError(404, 'not_found', 'Board column not found.');

  // Detach active tasks from this column (keep board_id). Must not report success on failure.
  const { error: detachError } = await userClient
    .from('tasks')
    .update({ column_id: null })
    .eq('column_id', columnId)
    .eq('board_id', boardId)
    .eq('workspace_id', workspaceId)
    .is('deleted_at', null);
  if (detachError) {
    // Best-effort rollback: re-activate the column if detachment failed.
    await userClient
      .from('board_columns')
      .update({ deleted_at: null })
      .eq('id', columnId)
      .eq('board_id', boardId)
      .eq('workspace_id', workspaceId);
    throw mapDbError(detachError, 'Column was not deleted because active tasks could not be detached.');
  }

  return { deleted: true, id: columnId };
}

async function hardDeleteColumn(userClient, workspaceId, boardId, columnId) {
  await ensureBoardInWorkspace(userClient, workspaceId, boardId);
  const { data, error } = await userClient
    .from('board_columns')
    .delete()
    .eq('id', columnId)
    .eq('board_id', boardId)
    .eq('workspace_id', workspaceId)
    .select('id')
    .maybeSingle();
  if (error) throw mapDbError(error, 'Unable to permanently delete board column.');
  if (!data) throw new AppError(404, 'not_found', 'Board column not found.');
  return { deleted: true, id: columnId };
}

module.exports = {
  listBoards, createBoard, getBoard, updateBoard, softDeleteBoard, hardDeleteBoard,
  listColumns, createColumn, updateColumn, softDeleteColumn, hardDeleteColumn,
};
