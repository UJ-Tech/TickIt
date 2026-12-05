const { AppError } = require('../middleware/errorHandler');
const { mapDbError, ensureActiveTaskInWorkspace, ensureActiveWorkspaceMember } = require('./db.service');

const APPROVAL_COLS = 'id, workspace_id, target_type, target_id, requested_by, approver_id, status, note, decided_by, decided_at, created_at, updated_at';

async function ensureTargetInWorkspace(userClient, workspaceId, targetType, targetId) {
  if (targetType === 'task') {
    return ensureActiveTaskInWorkspace(userClient, workspaceId, targetId);
  }

  const { data, error } = await userClient
    .from('notes')
    .select('id, workspace_id')
    .eq('id', targetId)
    .eq('workspace_id', workspaceId)
    .is('deleted_at', null)
    .maybeSingle();

  if (error) throw mapDbError(error, 'Unable to validate note.');
  if (!data) throw new AppError(404, 'not_found', 'Note not found.');
  return data;
}

async function listApprovals(userClient, workspaceId, filters = {}) {
  let query = userClient
    .from('approvals')
    .select(APPROVAL_COLS)
    .eq('workspace_id', workspaceId)
    .order('created_at', { ascending: false });

  if (filters.status) {
    query = query.eq('status', filters.status);
  }

  const { data, error } = await query;
  if (error) throw mapDbError(error, 'Unable to list approvals.', 'internal_error');
  return data || [];
}

async function createApproval(userClient, workspaceId, userId, payload) {
  await ensureTargetInWorkspace(userClient, workspaceId, payload.target_type, payload.target_id);
  if (payload.approver_id) {
    await ensureActiveWorkspaceMember(userClient, workspaceId, payload.approver_id);
  }

  const { data, error } = await userClient
    .from('approvals')
    .insert({
      workspace_id: workspaceId,
      requested_by: userId,
      ...payload,
    })
    .select(APPROVAL_COLS)
    .single();

  if (error) throw mapDbError(error, 'Unable to create approval request.');
  return data;
}

async function decideApproval(userClient, workspaceId, approvalId, userId, membership, decision) {
  const { data: existing, error: fetchError } = await userClient
    .from('approvals')
    .select(APPROVAL_COLS)
    .eq('id', approvalId)
    .eq('workspace_id', workspaceId)
    .maybeSingle();

  if (fetchError) throw mapDbError(fetchError, 'Unable to fetch approval.', 'internal_error');
  if (!existing) throw new AppError(404, 'not_found', 'Approval not found.');

  if (existing.status !== 'pending') {
    throw new AppError(409, 'conflict', 'This approval has already been decided.');
  }

  const isDesignatedApprover = existing.approver_id && existing.approver_id === userId;
  const isAdmin = ['owner', 'admin'].includes(membership.role);
  if (existing.approver_id && !isDesignatedApprover && !isAdmin) {
    throw new AppError(403, 'forbidden', 'Only the designated approver or a workspace admin can decide this request.');
  }

  const { data, error } = await userClient
    .from('approvals')
    .update({
      status: decision.status,
      ...(decision.note !== undefined ? { note: decision.note } : {}),
      decided_by: userId,
      decided_at: new Date().toISOString(),
    })
    .eq('id', approvalId)
    .eq('workspace_id', workspaceId)
    .select(APPROVAL_COLS)
    .maybeSingle();

  if (error) throw mapDbError(error, 'Unable to record approval decision.');
  if (!data) throw new AppError(404, 'not_found', 'Approval not found.');
  return data;
}

module.exports = {
  listApprovals,
  createApproval,
  decideApproval,
};
