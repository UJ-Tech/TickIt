const express = require('express');
const { asyncHandler } = require('../utils/asyncHandler');
const { requireWorkspaceMember, requireUuidParam } = require('../middleware/authorize');

function createFocusRouter({ focusController, authenticate }) {
  const router = express.Router({ mergeParams: true });
  const member = requireWorkspaceMember();
  const sessionUuid = requireUuidParam('sessionId', 'invalid_session_id', 'Invalid focus session ID format.');

  router.use(authenticate);
  router.get('/', member, asyncHandler(focusController.list));
  router.post('/', member, asyncHandler(focusController.create));
  router.patch('/:sessionId', sessionUuid, member, asyncHandler(focusController.patch));

  return router;
}

module.exports = { createFocusRouter };
