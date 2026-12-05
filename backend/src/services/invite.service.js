const crypto = require('node:crypto');
const { AppError } = require('../middleware/errorHandler');
const { mapDbError } = require('./db.service');
const logger = require('../utils/logger');

const INVITE_COLS = 'id, workspace_id, email, role, expires_at, accepted_at, accepted_by, created_by, created_at';

function hashToken(rawToken) {
  return crypto.createHash('sha256').update(rawToken, 'utf8').digest('hex');
}

async function listInvites(userClient, workspaceId) {
  const { data, error } = await userClient
    .from('invites')
    .select(INVITE_COLS)
    .eq('workspace_id', workspaceId)
    .is('accepted_at', null)
    .order('created_at', { ascending: false });

  if (error) {
    throw mapDbError(error, 'Unable to list workspace invites.', 'internal_error');
  }

  return data || [];
}

async function createInvite(userClient, workspaceId, userId, { email, role, expiresInDays }, mailService = null) {
  const { data: workspace, error: wsError } = await userClient
    .from('workspaces')
    .select('id, name, kind')
    .eq('id', workspaceId)
    .is('deleted_at', null)
    .maybeSingle();

  if (wsError) {
    throw mapDbError(wsError, 'Unable to verify workspace.', 'internal_error');
  }
  if (!workspace) {
    throw new AppError(404, 'not_found', 'Workspace not found.');
  }
  if (workspace.kind !== 'team') {
    throw new AppError(400, 'personal_workspace_no_invites', 'Personal workspaces do not support invites.');
  }

  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + expiresInDays * 24 * 60 * 60 * 1000).toISOString();

  const { data, error } = await userClient
    .from('invites')
    .insert({
      workspace_id: workspaceId,
      email,
      role,
      token_hash: tokenHash,
      expires_at: expiresAt,
      created_by: userId,
    })
    .select(INVITE_COLS)
    .single();

  if (error) {
    throw mapDbError(error, 'Unable to create workspace invite.');
  }

  let emailDelivery = { sent: false, transport: 'none' };
  if (mailService?.sendWorkspaceInvite) {
    emailDelivery = await mailService.sendWorkspaceInvite({
      to: email,
      workspaceName: workspace.name,
      role,
      inviteToken: rawToken,
    });
  }

  return {
    invite: data,
    inviteToken: rawToken,
    emailDelivery,
  };
}

async function revokeInvite(userClient, workspaceId, inviteId) {
  const { data, error } = await userClient
    .from('invites')
    .delete()
    .eq('id', inviteId)
    .eq('workspace_id', workspaceId)
    .is('accepted_at', null)
    .select('id')
    .maybeSingle();

  if (error) {
    throw mapDbError(error, 'Unable to revoke invite.');
  }
  if (!data) {
    throw new AppError(404, 'not_found', 'Pending invite not found.');
  }

  return { deleted: true, id: inviteId };
}

async function acceptInvite(userClient, token) {
  const { data, error } = await userClient.rpc('accept_invite', { p_token: token });

  if (error) {
    const msg = error.message || '';
    logger.warn('accept_invite RPC failed', { code: error.code });
    if (msg.includes('invite_invalid_or_expired')) {
      throw new AppError(400, 'invite_invalid_or_expired', 'This invite is invalid or has expired.');
    }
    if (msg.includes('invite_email_mismatch')) {
      throw new AppError(403, 'invite_email_mismatch', 'This invite was sent to a different email address.');
    }
    if (msg.includes('workspace_not_available')) {
      throw new AppError(404, 'workspace_not_available', 'This workspace is no longer available.');
    }
    throw new AppError(400, 'invite_accept_failed', 'Unable to accept invite.');
  }

  return { workspaceId: data };
}

async function leaveWorkspace(userClient, workspaceId) {
  const { error } = await userClient.rpc('leave_workspace', { p_workspace_id: workspaceId });

  if (error) {
    const msg = error.message || '';
    logger.warn('leave_workspace RPC failed', { code: error.code });
    if (msg.includes('owner_must_transfer_or_delete_workspace')) {
      throw new AppError(
        400,
        'owner_cannot_leave',
        'Workspace owners must transfer ownership or delete the workspace before leaving.'
      );
    }
    if (msg.includes('not_a_member')) {
      throw new AppError(404, 'not_found', 'Active membership not found.');
    }
    throw new AppError(400, 'leave_workspace_failed', 'Unable to leave workspace.');
  }

  return { left: true, workspaceId };
}

module.exports = {
  hashToken,
  listInvites,
  createInvite,
  revokeInvite,
  acceptInvite,
  leaveWorkspace,
};
