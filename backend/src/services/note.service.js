const { AppError } = require('../middleware/errorHandler');
const { mapDbError } = require('./db.service');

const NOTE_COLS = 'id, workspace_id, title, content, created_by, created_at, updated_at';

async function listNotes(userClient, workspaceId) {
  const { data, error } = await userClient
    .from('notes')
    .select(NOTE_COLS)
    .eq('workspace_id', workspaceId)
    .is('deleted_at', null)
    .order('created_at', { ascending: false });
  if (error) throw mapDbError(error, 'Unable to list notes.', 'internal_error');
  return data || [];
}
async function createNote(userClient, workspaceId, userId, payload) {
  const { data, error } = await userClient
    .from('notes')
    .insert({ workspace_id: workspaceId, created_by: userId, ...payload })
    .select(NOTE_COLS)
    .single();
  if (error) throw mapDbError(error, 'Unable to create note.');
  return data;
}
async function getNote(userClient, workspaceId, noteId) {
  const { data, error } = await userClient
    .from('notes')
    .select(NOTE_COLS)
    .eq('id', noteId)
    .eq('workspace_id', workspaceId)
    .is('deleted_at', null)
    .maybeSingle();
  if (error) throw mapDbError(error, 'Unable to fetch note.', 'internal_error');
  if (!data) throw new AppError(404, 'not_found', 'Note not found.');
  return data;
}
async function updateNote(userClient, workspaceId, noteId, updates) {
  const { data, error } = await userClient
    .from('notes')
    .update(updates)
    .eq('id', noteId)
    .eq('workspace_id', workspaceId)
    .is('deleted_at', null)
    .select(NOTE_COLS)
    .maybeSingle();
  if (error) throw mapDbError(error, 'Unable to update note.');
  if (!data) throw new AppError(404, 'not_found', 'Note not found.');
  return data;
}
async function softDeleteNote(userClient, workspaceId, noteId) {
  const { data, error } = await userClient
    .from('notes')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', noteId)
    .eq('workspace_id', workspaceId)
    .is('deleted_at', null)
    .select('id')
    .maybeSingle();
  if (error) throw mapDbError(error, 'Unable to delete note.');
  if (!data) throw new AppError(404, 'not_found', 'Note not found.');
  return { deleted: true, id: noteId };
}
async function hardDeleteNote(userClient, workspaceId, noteId) {
  const { data, error } = await userClient
    .from('notes')
    .delete()
    .eq('id', noteId)
    .eq('workspace_id', workspaceId)
    .select('id')
    .maybeSingle();
  if (error) throw mapDbError(error, 'Unable to permanently delete note.');
  if (!data) throw new AppError(404, 'not_found', 'Note not found.');
  return { deleted: true, id: noteId };
}

module.exports = { listNotes, createNote, getNote, updateNote, softDeleteNote, hardDeleteNote };
