const { AppError } = require('../middleware/errorHandler');
const logger = require('../utils/logger');

function mapDbError(error, fallbackMessage, fallbackCode = 'db_error') {
  // Keep raw DB detail out of logs, but include the static operation label so
  // permission failures can be traced to the affected table/action.
  logger.warn('DB operation failed', { code: error.code, operation: fallbackMessage });
  // Common Postgres codes
  if (error.code === '23505') return new AppError(409, 'conflict', 'Resource already exists or violates a uniqueness constraint.');
  if (error.code === '23503') return new AppError(400, 'invalid_reference', 'Referenced resource does not exist or is not in this workspace.');
  if (error.code === '23514' || error.code === '22P02' || error.code === 'P0001') {
    return new AppError(400, 'invalid_request', 'Request violates a database constraint.');
  }
  if (error.code === '42501') return new AppError(403, 'forbidden', 'You do not have permission to perform this action.');
  return new AppError(500, fallbackCode, fallbackMessage);
}

async function ensureBoardInWorkspace(userClient, workspaceId, boardId) {
  const { data, error } = await userClient
    .from('boards')
    .select('id, workspace_id')
    .eq('id', boardId)
    .eq('workspace_id', workspaceId)
    .is('deleted_at', null)
    .maybeSingle();
  if (error) throw mapDbError(error, 'Unable to validate board.');
  if (!data) throw new AppError(404, 'not_found', 'Board not found.');
  return data;
}

async function ensureColumnInBoard(userClient, workspaceId, boardId, columnId) {
  const { data, error } = await userClient
    .from('board_columns')
    .select('id, board_id, workspace_id')
    .eq('id', columnId)
    .eq('board_id', boardId)
    .eq('workspace_id', workspaceId)
    .is('deleted_at', null)
    .maybeSingle();
  if (error) throw mapDbError(error, 'Unable to validate board column.');
  if (!data) throw new AppError(404, 'not_found', 'Board column not found.');
  return data;
}

async function ensureActiveTaskInWorkspace(userClient, workspaceId, taskId) {
  const { data, error } = await userClient
    .from('tasks')
    .select('id, workspace_id')
    .eq('id', taskId)
    .eq('workspace_id', workspaceId)
    .is('deleted_at', null)
    .maybeSingle();
  if (error) throw mapDbError(error, 'Unable to validate task.');
  if (!data) throw new AppError(404, 'not_found', 'Task not found.');
  return data;
}

async function ensureActiveNoteInWorkspace(userClient, workspaceId, noteId) {
  const { data, error } = await userClient
    .from('notes')
    .select('id, workspace_id')
    .eq('id', noteId)
    .eq('workspace_id', workspaceId)
    .is('deleted_at', null)
    .maybeSingle();
  if (error) throw mapDbError(error, 'Unable to validate note.');
  if (!data) throw new AppError(404, 'not_found', 'Note not found.');
  return data;
}

async function ensureActiveWorkspaceMember(userClient, workspaceId, userId) {
  const { data, error } = await userClient
    .from('memberships')
    .select('id')
    .eq('workspace_id', workspaceId)
    .eq('user_id', userId)
    .eq('status', 'active')
    .maybeSingle();
  if (error) throw mapDbError(error, 'Unable to validate workspace membership.');
  if (!data) throw new AppError(422, 'validation_failed', 'assigned_to must be an active member of this workspace.');
  return data;
}

module.exports = { mapDbError, ensureBoardInWorkspace, ensureColumnInBoard, ensureActiveTaskInWorkspace, ensureActiveNoteInWorkspace, ensureActiveWorkspaceMember };
