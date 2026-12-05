const { AppError } = require('../middleware/errorHandler');
const { mapDbError, ensureActiveTaskInWorkspace } = require('./db.service');

const FOCUS_COLS = 'id, workspace_id, user_id, task_id, planned_minutes, actual_seconds, status, started_at, ended_at, created_at, updated_at';

async function listFocusSessions(userClient, workspaceId, userId, filters = {}) {
  let query = userClient
    .from('focus_sessions')
    .select(FOCUS_COLS)
    .eq('workspace_id', workspaceId)
    .order('started_at', { ascending: false });

  if (filters.mine) {
    query = query.eq('user_id', userId);
  }
  if (filters.status) {
    query = query.eq('status', filters.status);
  }

  const { data, error } = await query;
  if (error) throw mapDbError(error, 'Unable to list focus sessions.', 'internal_error');
  return data || [];
}

async function createFocusSession(userClient, workspaceId, userId, payload) {
  if (payload.task_id) {
    await ensureActiveTaskInWorkspace(userClient, workspaceId, payload.task_id);
  }

  const { data, error } = await userClient
    .from('focus_sessions')
    .insert({
      workspace_id: workspaceId,
      user_id: userId,
      ...payload,
    })
    .select(FOCUS_COLS)
    .single();

  if (error) throw mapDbError(error, 'Unable to start focus session.');
  return data;
}

async function updateFocusSession(userClient, workspaceId, sessionId, userId, updates) {
  const payload = { ...updates };
  if ((payload.status === 'completed' || payload.status === 'abandoned') && payload.ended_at === undefined) {
    payload.ended_at = new Date().toISOString();
  }

  const { data, error } = await userClient
    .from('focus_sessions')
    .update(payload)
    .eq('id', sessionId)
    .eq('workspace_id', workspaceId)
    .eq('user_id', userId)
    .select(FOCUS_COLS)
    .maybeSingle();

  if (error) throw mapDbError(error, 'Unable to update focus session.');
  if (!data) throw new AppError(404, 'not_found', 'Focus session not found.');
  return data;
}

module.exports = {
  listFocusSessions,
  createFocusSession,
  updateFocusSession,
};
