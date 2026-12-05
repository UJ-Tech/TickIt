const express = require('express');
const { asyncHandler } = require('../utils/asyncHandler');
const { requireWorkspaceMember, requireWorkspaceRole, requireUuidParam } = require('../middleware/authorize');

function createWorkspaceInviteRouter({ inviteController, authenticate }) {
  const router = express.Router({ mergeParams: true });
  const member = requireWorkspaceMember();
  const admin = requireWorkspaceRole(['owner', 'admin']);

  router.use(authenticate);

  router.get('/', member, admin, asyncHandler(inviteController.list));
  router.post('/', member, admin, asyncHandler(inviteController.create));
  router.delete(
    '/:inviteId',
    requireUuidParam('inviteId', 'invalid_invite_id', 'Invalid invite ID format.'),
    member,
    admin,
    asyncHandler(inviteController.revoke)
  );

  return router;
}

function createInviteRouter({ inviteController, authenticate }) {
  const router = express.Router();

  router.use(authenticate);
  router.post('/accept', asyncHandler(inviteController.accept));

  return router;
}

module.exports = {
  createInviteRouter,
  createWorkspaceInviteRouter,
  createInviteAcceptRouter: createInviteRouter,
};
