const crypto = require('node:crypto');
const { AppError } = require('../middleware/errorHandler');
const { mapDbError, ensureActiveTaskInWorkspace } = require('./db.service');
const { MAX_FILE_BYTES } = require('../validators/findControl.validator');

const ATTACHMENTS_BUCKET = process.env.SUPABASE_ATTACHMENTS_BUCKET || 'attachments';
const FILE_COLS = 'id, workspace_id, task_id, note_id, uploaded_by, file_name, mime_type, size_bytes, storage_path, scan_status, created_at';
const EXPORT_COLS = 'id, user_id, format, status, payload, created_at, completed_at';
const DELETION_COLS = 'id, user_id, status, reason, scheduled_for, cancelled_at, created_at';

function escapeLike(value) {
  return value.replace(/[%_\\]/g, '\\$&');
}

async function searchWorkspace(userClient, workspaceId, { q, limit }) {
  const pattern = `%${escapeLike(q)}%`;

  const [tasksRes, notesRes, boardsRes] = await Promise.all([
    userClient
      .from('tasks')
      .select('id, title, description, status, priority, due_at, updated_at')
      .eq('workspace_id', workspaceId)
      .is('deleted_at', null)
      .or(`title.ilike.${pattern},description.ilike.${pattern}`)
      .limit(limit),
    userClient
      .from('notes')
      .select('id, title, content, updated_at')
      .eq('workspace_id', workspaceId)
      .is('deleted_at', null)
      .or(`title.ilike.${pattern},content.ilike.${pattern}`)
      .limit(limit),
    userClient
      .from('boards')
      .select('id, title, description, kind, updated_at')
      .eq('workspace_id', workspaceId)
      .is('deleted_at', null)
      .or(`title.ilike.${pattern},description.ilike.${pattern}`)
      .limit(limit),
  ]);

  if (tasksRes.error) throw mapDbError(tasksRes.error, 'Unable to search tasks.', 'internal_error');
  if (notesRes.error) throw mapDbError(notesRes.error, 'Unable to search notes.', 'internal_error');
  if (boardsRes.error) throw mapDbError(boardsRes.error, 'Unable to search boards.', 'internal_error');

  return {
    query: q,
    tasks: tasksRes.data || [],
    notes: notesRes.data || [],
    boards: boardsRes.data || [],
  };
}

async function listFiles(userClient, workspaceId) {
  const { data, error } = await userClient
    .from('files')
    .select(FILE_COLS)
    .eq('workspace_id', workspaceId)
    .is('deleted_at', null)
    .order('created_at', { ascending: false });

  if (error) throw mapDbError(error, 'Unable to list files.', 'internal_error');
  return data || [];
}

async function createFileRecord(userClient, workspaceId, userId, payload) {
  if (payload.task_id) {
    await ensureActiveTaskInWorkspace(userClient, workspaceId, payload.task_id);
  }
  if (payload.note_id) {
    const { data: note, error: noteErr } = await userClient
      .from('notes')
      .select('id')
      .eq('id', payload.note_id)
      .eq('workspace_id', workspaceId)
      .is('deleted_at', null)
      .maybeSingle();
    if (noteErr) throw mapDbError(noteErr, 'Unable to validate note.');
    if (!note) throw new AppError(404, 'not_found', 'Note not found.');
  }

  const { data, error } = await userClient
    .from('files')
    .insert({
      workspace_id: workspaceId,
      uploaded_by: userId,
      ...payload,
    })
    .select(FILE_COLS)
    .single();

  if (error) throw mapDbError(error, 'Unable to create file record.');
  return data;
}

async function createUploadUrl(userClient, workspaceId, { file_name }) {
  const safeName = file_name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120) || 'file';
  const storagePath = `${workspaceId}/${crypto.randomUUID()}-${safeName}`;

  const { data, error } = await userClient.storage
    .from(ATTACHMENTS_BUCKET)
    .createSignedUploadUrl(storagePath);

  if (error || !data?.signedUrl) {
    throw new AppError(502, 'storage_error', 'Unable to create signed upload URL.');
  }

  return {
    bucket: ATTACHMENTS_BUCKET,
    storage_path: storagePath,
    signedUrl: data.signedUrl,
    token: data.token || null,
    maxBytes: MAX_FILE_BYTES,
  };
}

async function createDownloadUrl(userClient, workspaceId, fileId) {
  const { data: file, error: fetchErr } = await userClient
    .from('files')
    .select(FILE_COLS)
    .eq('id', fileId)
    .eq('workspace_id', workspaceId)
    .is('deleted_at', null)
    .maybeSingle();

  if (fetchErr) throw mapDbError(fetchErr, 'Unable to fetch file.', 'internal_error');
  if (!file) throw new AppError(404, 'not_found', 'File not found.');

  if (file.scan_status === 'infected') {
    throw new AppError(403, 'file_blocked', 'This file failed security scanning and cannot be downloaded.');
  }

  const expiresIn = 300;
  const { data, error } = await userClient.storage
    .from(ATTACHMENTS_BUCKET)
    .createSignedUrl(file.storage_path, expiresIn);

  if (error || !data?.signedUrl) {
    throw new AppError(502, 'storage_error', 'Unable to create signed download URL.');
  }

  return {
    signedUrl: data.signedUrl,
    expiresIn,
    file,
  };
}

async function softDeleteFile(userClient, workspaceId, fileId) {
  const { data, error } = await userClient
    .from('files')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', fileId)
    .eq('workspace_id', workspaceId)
    .is('deleted_at', null)
    .select('id')
    .maybeSingle();

  if (error) throw mapDbError(error, 'Unable to delete file.');
  if (!data) throw new AppError(404, 'not_found', 'File not found.');
  return { deleted: true, id: fileId };
}

async function listExports(userClient, userId) {
  const { data, error } = await userClient
    .from('export_jobs')
    .select('id, user_id, format, status, created_at, completed_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(20);

  if (error) throw mapDbError(error, 'Unable to list exports.', 'internal_error');
  return data || [];
}

async function createExportJob(userClient, userId, { format }, mailService = null) {
  const [profileRes, prefsRes, workspacesRes] = await Promise.all([
    userClient.from('profiles').select('id, name, email, time_zone, locale').eq('id', userId).maybeSingle(),
    userClient.from('user_preferences').select('theme, push_enabled, quiet_hours, analytics_consent, offline_sync_enabled, focus_cadence_minutes').eq('user_id', userId).maybeSingle(),
    userClient.from('workspaces').select('id, name, kind, created_at').is('deleted_at', null),
  ]);

  if (profileRes.error) throw mapDbError(profileRes.error, 'Unable to read profile for export.');
  if (prefsRes.error) throw mapDbError(prefsRes.error, 'Unable to read preferences for export.');
  if (workspacesRes.error) throw mapDbError(workspacesRes.error, 'Unable to read workspaces for export.');

  const snapshot = {
    exportedAt: new Date().toISOString(),
    format,
    profile: profileRes.data || null,
    preferences: prefsRes.data || null,
    workspaces: workspacesRes.data || [],
  };

  const now = new Date().toISOString();
  const { data, error } = await userClient
    .from('export_jobs')
    .insert({
      user_id: userId,
      format,
      status: 'ready',
      payload: snapshot,
      completed_at: now,
    })
    .select(EXPORT_COLS)
    .single();

  if (error) throw mapDbError(error, 'Unable to create export job.');

  if (mailService?.sendExportReady && profileRes.data?.email) {
    await mailService.sendExportReady({
      to: profileRes.data.email,
      format,
      exportId: data.id,
    });
  }

  return data;
}

async function getDeletionStatus(userClient, userId) {
  const { data, error } = await userClient
    .from('deletion_jobs')
    .select(DELETION_COLS)
    .eq('user_id', userId)
    .eq('status', 'scheduled')
    .order('created_at', { ascending: false })
    .maybeSingle();

  if (error) throw mapDbError(error, 'Unable to fetch deletion status.', 'internal_error');
  return data || null;
}

async function scheduleDeletion(userClient, userId, { reason }) {
  const existing = await getDeletionStatus(userClient, userId);
  if (existing) {
    throw new AppError(409, 'conflict', 'Account deletion is already scheduled.');
  }

  const scheduledFor = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();
  const { data, error } = await userClient
    .from('deletion_jobs')
    .insert({
      user_id: userId,
      status: 'scheduled',
      reason,
      scheduled_for: scheduledFor,
    })
    .select(DELETION_COLS)
    .single();

  if (error) throw mapDbError(error, 'Unable to schedule account deletion.');
  return data;
}

async function cancelDeletion(userClient, userId) {
  const existing = await getDeletionStatus(userClient, userId);
  if (!existing) {
    throw new AppError(404, 'not_found', 'No scheduled account deletion found.');
  }

  const { data, error } = await userClient
    .from('deletion_jobs')
    .update({
      status: 'cancelled',
      cancelled_at: new Date().toISOString(),
    })
    .eq('id', existing.id)
    .eq('user_id', userId)
    .select(DELETION_COLS)
    .single();

  if (error) throw mapDbError(error, 'Unable to cancel account deletion.');
  return data;
}

module.exports = {
  searchWorkspace,
  listFiles,
  createUploadUrl,
  createDownloadUrl,
  createFileRecord,
  softDeleteFile,
  listExports,
  createExportJob,
  getDeletionStatus,
  scheduleDeletion,
  cancelDeletion,
};
