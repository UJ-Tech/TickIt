const { AppError } = require('../middleware/errorHandler');
const { mapDbError, ensureBoardInWorkspace, ensureColumnInBoard, ensureActiveNoteInWorkspace, ensureActiveWorkspaceMember } = require('./db.service');

const TASK_COLS = 'id, workspace_id, board_id, column_id, title, description, status, priority, kind, duration_minutes, metadata, due_at, position, created_by, assigned_to, created_at, updated_at';

async function validateTaskPlacement(userClient, workspaceId, payload) {
  if (payload.board_id) {
    await ensureBoardInWorkspace(userClient, workspaceId, payload.board_id);
  }
  if (payload.column_id) {
    if (!payload.board_id) throw new AppError(422, 'validation_failed', 'board_id is required when column_id is provided.');
    await ensureColumnInBoard(userClient, workspaceId, payload.board_id, payload.column_id);
  }
}

async function validateAssignee(userClient, workspaceId, assignedTo) {
  if (assignedTo) {
    await ensureActiveWorkspaceMember(userClient, workspaceId, assignedTo);
  }
}

async function validateLinkedNote(userClient, workspaceId, metadata) {
  if (metadata?.linked_note_id) {
    await ensureActiveNoteInWorkspace(userClient, workspaceId, metadata.linked_note_id);
  }
}

async function listTasks(userClient, workspaceId, filters = {}) {
  let query = userClient
    .from('tasks')
    .select(TASK_COLS)
    .eq('workspace_id', workspaceId)
    .is('deleted_at', null)
    .order('created_at', { ascending: false });
  if (filters.board_id) query = query.eq('board_id', filters.board_id);
  if (filters.column_id) query = query.eq('column_id', filters.column_id);
  if (filters.status) query = query.eq('status', filters.status);
  if (filters.assigned_to) query = query.eq('assigned_to', filters.assigned_to);
  const { data, error } = await query;
  if (error) throw mapDbError(error, 'Unable to list tasks.', 'internal_error');
  return data || [];
}

async function createTask(userClient, workspaceId, userId, payload) {
  await validateTaskPlacement(userClient, workspaceId, payload);
  await validateAssignee(userClient, workspaceId, payload.assigned_to);
  await validateLinkedNote(userClient, workspaceId, payload.metadata);
  const { data, error } = await userClient
    .from('tasks')
    .insert({ workspace_id: workspaceId, created_by: userId, ...payload })
    .select(TASK_COLS)
    .single();
  if (error) throw mapDbError(error, 'Unable to create task.');
  return data;
}

async function getTask(userClient, workspaceId, taskId) {
  const { data, error } = await userClient
    .from('tasks')
    .select(TASK_COLS)
    .eq('id', taskId)
    .eq('workspace_id', workspaceId)
    .is('deleted_at', null)
    .maybeSingle();
  if (error) throw mapDbError(error, 'Unable to fetch task.', 'internal_error');
  if (!data) throw new AppError(404, 'not_found', 'Task not found.');
  return data;
}

async function updateTask(userClient, workspaceId, taskId, updates) {
  // If placement fields are being changed, validate using effective values
  if (updates.board_id !== undefined || updates.column_id !== undefined) {
    const current = await getTask(userClient, workspaceId, taskId);
    const effective = {
      board_id: updates.board_id !== undefined ? updates.board_id : current.board_id,
      column_id: updates.column_id !== undefined ? updates.column_id : current.column_id,
    };
    if (effective.column_id && !effective.board_id) {
      throw new AppError(422, 'validation_failed', 'column_id requires a board_id.');
    }
    await validateTaskPlacement(userClient, workspaceId, effective);
  }
  if (updates.assigned_to !== undefined) {
    await validateAssignee(userClient, workspaceId, updates.assigned_to);
  }
  if (updates.metadata !== undefined) {
    await validateLinkedNote(userClient, workspaceId, updates.metadata);
  }
  const { data, error } = await userClient
    .from('tasks')
    .update(updates)
    .eq('id', taskId)
    .eq('workspace_id', workspaceId)
    .is('deleted_at', null)
    .select(TASK_COLS)
    .maybeSingle();
  if (error) throw mapDbError(error, 'Unable to update task.');
  if (!data) throw new AppError(404, 'not_found', 'Task not found.');
  return data;
}

async function softDeleteTask(userClient, workspaceId, taskId) {
  const { data, error } = await userClient
    .from('tasks')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', taskId)
    .eq('workspace_id', workspaceId)
    .is('deleted_at', null)
    .select('id')
    .maybeSingle();
  if (error) throw mapDbError(error, 'Unable to delete task.');
  if (!data) throw new AppError(404, 'not_found', 'Task not found.');
  return { deleted: true, id: taskId };
}

async function hardDeleteTask(userClient, workspaceId, taskId) {
  const { data, error } = await userClient
    .from('tasks')
    .delete()
    .eq('id', taskId)
    .eq('workspace_id', workspaceId)
    .select('id')
    .maybeSingle();
  if (error) throw mapDbError(error, 'Unable to permanently delete task.');
  if (!data) throw new AppError(404, 'not_found', 'Task not found.');
  return { deleted: true, id: taskId };
}

module.exports = { listTasks, createTask, getTask, updateTask, softDeleteTask, hardDeleteTask };
