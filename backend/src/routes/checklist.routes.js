const express = require('express');
const { asyncHandler } = require('../utils/asyncHandler');
const { requireWorkspaceMember, requireWorkspaceRole, requireUuidParam } = require('../middleware/authorize');

function createChecklistRouter({ checklistController, authenticate }) {
  const router = express.Router({ mergeParams: true });
  const member = requireWorkspaceMember();
  const writer = requireWorkspaceRole(['owner', 'admin', 'member']);
  const noteUuid = requireUuidParam('noteId', 'invalid_note_id', 'Invalid note ID format.');
  const itemUuid = requireUuidParam('itemId', 'invalid_item_id', 'Invalid checklist item ID format.');

  router.use(authenticate);
  router.get('/', noteUuid, member, asyncHandler(checklistController.list));
  router.post('/', noteUuid, member, writer, asyncHandler(checklistController.create));
  router.patch('/:itemId', noteUuid, itemUuid, member, writer, asyncHandler(checklistController.patch));
  router.delete('/:itemId', noteUuid, itemUuid, member, writer, asyncHandler(checklistController.softDelete));

  return router;
}

module.exports = { createChecklistRouter };
