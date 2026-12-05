const express = require('express');
const { asyncHandler } = require('../utils/asyncHandler');
const { requireWorkspaceMember, requireWorkspaceRole, requireUuidParam } = require('../middleware/authorize');

function createBoardRouter({ boardController, authenticate }) {
  const router = express.Router({ mergeParams: true });
  const member = requireWorkspaceMember();
  const writer = requireWorkspaceRole(['owner', 'admin', 'member']);
  const admin = requireWorkspaceRole(['owner', 'admin']);

  router.use(authenticate);

  router.get('/', member, asyncHandler(boardController.list));
  router.post('/', member, writer, asyncHandler(boardController.create));
  router.get('/:boardId', requireUuidParam('boardId', 'invalid_board_id', 'Invalid board ID format.'), member, asyncHandler(boardController.getById));
  router.patch('/:boardId', requireUuidParam('boardId', 'invalid_board_id', 'Invalid board ID format.'), member, writer, asyncHandler(boardController.patch));
  router.delete('/:boardId', requireUuidParam('boardId', 'invalid_board_id', 'Invalid board ID format.'), member, writer, asyncHandler(boardController.softDelete));
  router.delete('/:boardId/permanent', requireUuidParam('boardId', 'invalid_board_id', 'Invalid board ID format.'), member, admin, asyncHandler(boardController.hardDelete));

  // Columns
  router.get('/:boardId/columns', requireUuidParam('boardId', 'invalid_board_id', 'Invalid board ID format.'), member, asyncHandler(boardController.listColumns));
  router.post('/:boardId/columns', requireUuidParam('boardId', 'invalid_board_id', 'Invalid board ID format.'), member, writer, asyncHandler(boardController.createColumn));
  router.patch('/:boardId/columns/:columnId', requireUuidParam('boardId', 'invalid_board_id', 'Invalid board ID format.'), requireUuidParam('columnId', 'invalid_column_id', 'Invalid column ID format.'), member, writer, asyncHandler(boardController.patchColumn));
  router.delete('/:boardId/columns/:columnId', requireUuidParam('boardId', 'invalid_board_id', 'Invalid board ID format.'), requireUuidParam('columnId', 'invalid_column_id', 'Invalid column ID format.'), member, writer, asyncHandler(boardController.softDeleteColumn));
  router.delete('/:boardId/columns/:columnId/permanent', requireUuidParam('boardId', 'invalid_board_id', 'Invalid board ID format.'), requireUuidParam('columnId', 'invalid_column_id', 'Invalid column ID format.'), member, admin, asyncHandler(boardController.hardDeleteColumn));

  return router;
}

module.exports = { createBoardRouter };
