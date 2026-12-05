const { AppError } = require('../middleware/errorHandler');
const { mapDbError, ensureActiveTaskInWorkspace } = require('./db.service');

const COMMENT_COLS = 'id, workspace_id, task_id, user_id, parent_comment_id, content, created_at, updated_at';

async function listComments(userClient, workspaceId, taskId) {
  await ensureActiveTaskInWorkspace(userClient, workspaceId, taskId);
  const { data, error } = await userClient
    .from('task_comments')
    .select(COMMENT_COLS)
    .eq('workspace_id', workspaceId)
    .eq('task_id', taskId)
    .is('deleted_at', null)
    .order('created_at', { ascending: true });
  if (error) throw mapDbError(error, 'Unable to list task comments.', 'internal_error');
  return data || [];
}

async function createComment(userClient, workspaceId, taskId, userId, payload) {
  await ensureActiveTaskInWorkspace(userClient, workspaceId, taskId);
  const { data, error } = await userClient
    .from('task_comments')
    .insert({
      workspace_id: workspaceId,
      task_id: taskId,
      user_id: userId,
      content: payload.content,
      parent_comment_id: payload.parent_comment_id || null,
    })
    .select(COMMENT_COLS)
    .single();
  if (error) throw mapDbError(error, 'Unable to create task comment.');
  return data;
}

async function getComment(userClient, workspaceId, taskId, commentId) {
  const { data, error } = await userClient
    .from('task_comments')
    .select(COMMENT_COLS)
    .eq('id', commentId)
    .eq('task_id', taskId)
    .eq('workspace_id', workspaceId)
    .is('deleted_at', null)
    .maybeSingle();
  if (error) throw mapDbError(error, 'Unable to fetch task comment.', 'internal_error');
  if (!data) throw new AppError(404, 'not_found', 'Comment not found.');
  return data;
}

async function patchComment(userClient, workspaceId, taskId, commentId, updates, membership, userId) {
  await ensureActiveTaskInWorkspace(userClient, workspaceId, taskId);
  const existing = await getComment(userClient, workspaceId, taskId, commentId);

  const isAuthor = existing.user_id === userId;
  const isAdmin = ['owner', 'admin'].includes(membership.role);

  if (updates.content !== undefined && !isAuthor) {
    throw new AppError(403, 'forbidden', 'Only the comment author can edit comment content.');
  }
  if (!isAuthor && !isAdmin) {
    throw new AppError(403, 'forbidden', 'You do not have permission to modify this comment.');
  }

  const { data, error } = await userClient
    .from('task_comments')
    .update(updates)
    .eq('id', commentId)
    .eq('task_id', taskId)
    .eq('workspace_id', workspaceId)
    .is('deleted_at', null)
    .select(COMMENT_COLS)
    .maybeSingle();
  if (error) throw mapDbError(error, 'Unable to update task comment.');
  if (!data) throw new AppError(404, 'not_found', 'Comment not found.');
  return data;
}

async function softDeleteComment(userClient, workspaceId, taskId, commentId, membership, userId) {
  await ensureActiveTaskInWorkspace(userClient, workspaceId, taskId);
  const existing = await getComment(userClient, workspaceId, taskId, commentId);
  const isAuthor = existing.user_id === userId;
  const isAdmin = ['owner', 'admin'].includes(membership.role);
  if (!isAuthor && !isAdmin) {
    throw new AppError(403, 'forbidden', 'You do not have permission to delete this comment.');
  }

  const { data, error } = await userClient
    .from('task_comments')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', commentId)
    .eq('task_id', taskId)
    .eq('workspace_id', workspaceId)
    .is('deleted_at', null)
    .select('id')
    .maybeSingle();
  if (error) throw mapDbError(error, 'Unable to delete task comment.');
  if (!data) throw new AppError(404, 'not_found', 'Comment not found.');
  return { deleted: true, id: commentId };
}

async function hardDeleteComment(userClient, workspaceId, taskId, commentId) {
  await ensureActiveTaskInWorkspace(userClient, workspaceId, taskId);
  const { data, error } = await userClient
    .from('task_comments')
    .delete()
    .eq('id', commentId)
    .eq('task_id', taskId)
    .eq('workspace_id', workspaceId)
    .select('id')
    .maybeSingle();
  if (error) throw mapDbError(error, 'Unable to permanently delete task comment.');
  if (!data) throw new AppError(404, 'not_found', 'Comment not found.');
  return { deleted: true, id: commentId };
}

module.exports = { listComments, createComment, getComment, patchComment, softDeleteComment, hardDeleteComment };
