const express = require('express');
const { asyncHandler } = require('../utils/asyncHandler');
const { requireWorkspaceMember, requireWorkspaceRole, requireUuidParam } = require('../middleware/authorize');

function createApprovalRouter({ approvalController, authenticate }) {
  const router = express.Router({ mergeParams: true });
  const member = requireWorkspaceMember();
  const writer = requireWorkspaceRole(['owner', 'admin', 'member']);
  const approvalUuid = requireUuidParam('approvalId', 'invalid_approval_id', 'Invalid approval ID format.');

  router.use(authenticate);
  router.get('/', member, asyncHandler(approvalController.list));
  router.post('/', member, writer, asyncHandler(approvalController.create));
  router.post('/:approvalId/decide', approvalUuid, member, writer, asyncHandler(approvalController.decide));

  return router;
}

module.exports = { createApprovalRouter };
