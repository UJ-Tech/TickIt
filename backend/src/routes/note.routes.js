const express = require('express');
const { asyncHandler } = require('../utils/asyncHandler');
const { requireWorkspaceMember, requireWorkspaceRole, requireUuidParam } = require('../middleware/authorize');

function createNoteRouter({ noteController, authenticate }) {
  const router = express.Router({ mergeParams: true });
  const member = requireWorkspaceMember();
  const writer = requireWorkspaceRole(['owner', 'admin', 'member']);
  const admin = requireWorkspaceRole(['owner', 'admin']);

  router.use(authenticate);
  router.get('/', member, asyncHandler(noteController.list));
  router.post('/', member, writer, asyncHandler(noteController.create));
  router.get('/:noteId', requireUuidParam('noteId', 'invalid_note_id', 'Invalid note ID format.'), member, asyncHandler(noteController.getById));
  router.patch('/:noteId', requireUuidParam('noteId', 'invalid_note_id', 'Invalid note ID format.'), member, writer, asyncHandler(noteController.patch));
  router.delete('/:noteId', requireUuidParam('noteId', 'invalid_note_id', 'Invalid note ID format.'), member, writer, asyncHandler(noteController.softDelete));
  router.delete('/:noteId/permanent', requireUuidParam('noteId', 'invalid_note_id', 'Invalid note ID format.'), member, admin, asyncHandler(noteController.hardDelete));

  return router;
}

module.exports = { createNoteRouter };
