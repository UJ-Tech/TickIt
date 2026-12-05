const express = require('express');
const { asyncHandler } = require('../utils/asyncHandler');
const { requireWorkspaceMember, requireWorkspaceRole, requireUuidParam } = require('../middleware/authorize');

function createSearchRouter({ findControlController, authenticate }) {
  const router = express.Router({ mergeParams: true });
  router.use(authenticate);
  router.get('/', requireWorkspaceMember(), asyncHandler(findControlController.search));
  return router;
}

function createFileRouter({ findControlController, authenticate }) {
  const router = express.Router({ mergeParams: true });
  const member = requireWorkspaceMember();
  const writer = requireWorkspaceRole(['owner', 'admin', 'member']);
  const fileUuid = requireUuidParam('fileId', 'invalid_file_id', 'Invalid file ID format.');

  router.use(authenticate);
  router.get('/', member, asyncHandler(findControlController.listFiles));
  router.post('/upload-url', member, writer, asyncHandler(findControlController.createUploadUrl));
  router.get('/:fileId/download-url', fileUuid, member, asyncHandler(findControlController.getDownloadUrl));
  router.post('/', member, writer, asyncHandler(findControlController.createFile));
  router.delete('/:fileId', fileUuid, member, writer, asyncHandler(findControlController.deleteFile));
  return router;
}

function createExportRouter({ findControlController, authenticate }) {
  const router = express.Router();
  router.use(authenticate);
  router.get('/', asyncHandler(findControlController.listExports));
  router.post('/', asyncHandler(findControlController.createExport));
  return router;
}

function createDeletionRouter({ findControlController, authenticate }) {
  const router = express.Router();
  router.use(authenticate);
  router.get('/', asyncHandler(findControlController.getDeletion));
  router.post('/', asyncHandler(findControlController.scheduleDeletion));
  router.post('/cancel', asyncHandler(findControlController.cancelDeletion));
  return router;
}

module.exports = {
  createSearchRouter,
  createFileRouter,
  createExportRouter,
  createDeletionRouter,
};
