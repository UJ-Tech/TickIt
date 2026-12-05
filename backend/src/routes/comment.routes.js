const express = require('express');
const { asyncHandler } = require('../utils/asyncHandler');
const { requireWorkspaceMember, requireWorkspaceRole, requireUuidParam } = require('../middleware/authorize');

function createCommentRouter({ commentController, authenticate }) {
  const router = express.Router({ mergeParams: true });
  const member = requireWorkspaceMember();
  const writer = requireWorkspaceRole(['owner', 'admin', 'member']);
  const admin = requireWorkspaceRole(['owner', 'admin']);

  router.use(authenticate);
  router.get('/', requireUuidParam('taskId', 'invalid_task_id', 'Invalid task ID format.'), member, asyncHandler(commentController.list));
  router.post('/', requireUuidParam('taskId', 'invalid_task_id', 'Invalid task ID format.'), member, writer, asyncHandler(commentController.create));
  router.patch('/:commentId', requireUuidParam('taskId', 'invalid_task_id', 'Invalid task ID format.'), requireUuidParam('commentId', 'invalid_comment_id', 'Invalid comment ID format.'), member, writer, asyncHandler(commentController.patch));
  router.delete('/:commentId', requireUuidParam('taskId', 'invalid_task_id', 'Invalid task ID format.'), requireUuidParam('commentId', 'invalid_comment_id', 'Invalid comment ID format.'), member, writer, asyncHandler(commentController.softDelete));
  router.delete('/:commentId/permanent', requireUuidParam('taskId', 'invalid_task_id', 'Invalid task ID format.'), requireUuidParam('commentId', 'invalid_comment_id', 'Invalid comment ID format.'), member, admin, asyncHandler(commentController.hardDelete));

  return router;
}

module.exports = { createCommentRouter };
