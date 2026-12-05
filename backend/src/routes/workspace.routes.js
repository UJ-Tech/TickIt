const express = require('express');
const { asyncHandler } = require('../utils/asyncHandler');
const { requireWorkspaceMember } = require('../middleware/authorize');

function createWorkspaceRouter({ workspaceController, authenticate }) {
  const router = express.Router();

  router.use(authenticate);

  router.get('/', asyncHandler(workspaceController.list));
  router.get('/:workspaceId', requireWorkspaceMember(), asyncHandler(workspaceController.getById));

  return router;
}

module.exports = { createWorkspaceRouter };

