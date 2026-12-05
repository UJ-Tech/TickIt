const { AppError } = require('../middleware/errorHandler');
const { mapDbError, ensureActiveTaskInWorkspace } = require('./db.service');

const CHECKLIST_COLS = 'id, workspace_id, note_id, label, checked, position, linked_task_id, created_by, created_at, updated_at';

async function ensureNoteInWorkspace(userClient, workspaceId, noteId) {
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

async function listChecklistItems(userClient, workspaceId, noteId) {
  await ensureNoteInWorkspace(userClient, workspaceId, noteId);
  const { data, error } = await userClient
    .from('note_checklists')
    .select(CHECKLIST_COLS)
    .eq('workspace_id', workspaceId)
    .eq('note_id', noteId)
    .is('deleted_at', null)
    .order('position', { ascending: true })
    .order('created_at', { ascending: true });

  if (error) throw mapDbError(error, 'Unable to list checklist items.', 'internal_error');
  return data || [];
}

async function createChecklistItem(userClient, workspaceId, noteId, userId, payload) {
  await ensureNoteInWorkspace(userClient, workspaceId, noteId);
  if (payload.linked_task_id) {
    await ensureActiveTaskInWorkspace(userClient, workspaceId, payload.linked_task_id);
  }

  const { data, error } = await userClient
    .from('note_checklists')
    .insert({
      workspace_id: workspaceId,
      note_id: noteId,
      created_by: userId,
      ...payload,
    })
    .select(CHECKLIST_COLS)
    .single();

  if (error) throw mapDbError(error, 'Unable to create checklist item.');
  return data;
}

async function updateChecklistItem(userClient, workspaceId, noteId, itemId, updates) {
  await ensureNoteInWorkspace(userClient, workspaceId, noteId);
  if (updates.linked_task_id) {
    await ensureActiveTaskInWorkspace(userClient, workspaceId, updates.linked_task_id);
  }

  const { data, error } = await userClient
    .from('note_checklists')
    .update(updates)
    .eq('id', itemId)
    .eq('note_id', noteId)
    .eq('workspace_id', workspaceId)
    .is('deleted_at', null)
    .select(CHECKLIST_COLS)
    .maybeSingle();

  if (error) throw mapDbError(error, 'Unable to update checklist item.');
  if (!data) throw new AppError(404, 'not_found', 'Checklist item not found.');
  return data;
}

async function softDeleteChecklistItem(userClient, workspaceId, noteId, itemId) {
  await ensureNoteInWorkspace(userClient, workspaceId, noteId);
  const { data, error } = await userClient
    .from('note_checklists')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', itemId)
    .eq('note_id', noteId)
    .eq('workspace_id', workspaceId)
    .is('deleted_at', null)
    .select('id')
    .maybeSingle();

  if (error) throw mapDbError(error, 'Unable to delete checklist item.');
  if (!data) throw new AppError(404, 'not_found', 'Checklist item not found.');
  return { deleted: true, id: itemId };
}

module.exports = {
  listChecklistItems,
  createChecklistItem,
  updateChecklistItem,
  softDeleteChecklistItem,
};
