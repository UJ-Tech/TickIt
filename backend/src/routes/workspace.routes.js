const express = require('express');
const { asyncHandler } = require('../utils/asyncHandler');
const { requireWorkspaceMember, requireWorkspaceRole, requireUuidParam } = require('../middleware/authorize');

function createWorkspaceRouter({ workspaceController, inviteController, authenticate }) {
  const router = express.Router();

  router.use(authenticate);

  router.get('/', asyncHandler(workspaceController.list));
  router.post('/', asyncHandler(workspaceController.create));
  router.get('/:workspaceId', requireWorkspaceMember(), asyncHandler(workspaceController.getById));
  router.get(
    '/:workspaceId/members',
    requireWorkspaceMember(),
    asyncHandler(workspaceController.listMembers)
  );
  router.patch(
    '/:workspaceId',
    requireWorkspaceMember(),
    requireWorkspaceRole(['owner', 'admin']),
    asyncHandler(workspaceController.update)
  );

  // Only owners/admins can see or hand out invites for a team workspace.
  router.get(
    '/:workspaceId/invites',
    requireWorkspaceMember(),
    requireWorkspaceRole(['owner', 'admin']),
    asyncHandler(inviteController.list)
  );
  router.post(
    '/:workspaceId/invites',
    requireWorkspaceMember(),
    requireWorkspaceRole(['owner', 'admin']),
    asyncHandler(inviteController.create)
  );
  router.delete(
    '/:workspaceId/invites/:inviteId',
    requireUuidParam('inviteId', 'invalid_invite_id', 'Invalid invite ID format.'),
    requireWorkspaceMember(),
    requireWorkspaceRole(['owner', 'admin']),
    asyncHandler(inviteController.revoke)
  );
  router.post(
    '/:workspaceId/leave',
    requireWorkspaceMember(),
    asyncHandler(inviteController.leave)
  );

  return router;
}

module.exports = { createWorkspaceRouter };

