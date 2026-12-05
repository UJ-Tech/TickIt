const express = require('express');
const { asyncHandler } = require('../utils/asyncHandler');
const { requireWorkspaceMember, requireWorkspaceRole, requireUuidParam } = require('../middleware/authorize');

function createTaskRouter({ taskController, authenticate }) {
  const router = express.Router({ mergeParams: true });
  const member = requireWorkspaceMember();
  const writer = requireWorkspaceRole(['owner', 'admin', 'member']);
  const admin = requireWorkspaceRole(['owner', 'admin']);

  router.use(authenticate);
  router.get('/', member, asyncHandler(taskController.list));
  router.post('/', member, writer, asyncHandler(taskController.create));
  router.get('/:taskId', requireUuidParam('taskId', 'invalid_task_id', 'Invalid task ID format.'), member, asyncHandler(taskController.getById));
  router.patch('/:taskId', requireUuidParam('taskId', 'invalid_task_id', 'Invalid task ID format.'), member, writer, asyncHandler(taskController.patch));
  router.delete('/:taskId', requireUuidParam('taskId', 'invalid_task_id', 'Invalid task ID format.'), member, writer, asyncHandler(taskController.softDelete));
  router.delete('/:taskId/permanent', requireUuidParam('taskId', 'invalid_task_id', 'Invalid task ID format.'), member, admin, asyncHandler(taskController.hardDelete));

  return router;
}

module.exports = { createTaskRouter };
