const express = require('express');
const { asyncHandler } = require('../utils/asyncHandler');
const { requireWorkspaceMember, requireWorkspaceRole, requireUuidParam } = require('../middleware/authorize');

function createSyncRouter({ syncController, authenticate }) {
  const router = express.Router({ mergeParams: true });
  const member = requireWorkspaceMember();
  const writer = requireWorkspaceRole(['owner', 'admin', 'member']);
  const conflictUuid = requireUuidParam('conflictId', 'invalid_conflict_id', 'Invalid conflict ID format.');

  router.use(authenticate);
  router.post('/push', member, writer, asyncHandler(syncController.push));
  router.get('/pull', member, asyncHandler(syncController.pull));
  router.get('/conflicts', member, asyncHandler(syncController.conflicts));
  router.post('/conflicts/:conflictId/resolve', conflictUuid, member, writer, asyncHandler(syncController.resolveConflict));
  router.get('/audit', member, asyncHandler(syncController.audit));

  return router;
}

module.exports = { createSyncRouter };
