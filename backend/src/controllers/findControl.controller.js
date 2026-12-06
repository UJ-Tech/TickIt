const findControlService = require('../services/findControl.service');
const {
  validateSearchQuery,
  validateFileUploadUrl,
  validateFileCreate,
  validateExportCreate,
  validateDeletionCreate,
} = require('../validators/findControl.validator');

function createFindControlController(service = findControlService, mailService = null) {
  async function search(req, res) {
    const params = validateSearchQuery(req.query);
    const results = await service.searchWorkspace(req.supabase, req.params.workspaceId, params);
    res.status(200).json(results);
  }

  async function listFiles(req, res) {
    const files = await service.listFiles(req.supabase, req.params.workspaceId);
    res.status(200).json({ files });
  }

  async function createUploadUrl(req, res) {
    const payload = validateFileUploadUrl(req.body);
    const upload = await service.createUploadUrl(req.supabase, req.params.workspaceId, payload);
    res.status(201).json(upload);
  }

  async function getDownloadUrl(req, res) {
    const download = await service.createDownloadUrl(req.supabase, req.params.workspaceId, req.params.fileId);
    res.status(200).json(download);
  }

  async function createFile(req, res) {
    const payload = validateFileCreate(req.body);
    const file = await service.createFileRecord(req.supabase, req.params.workspaceId, req.user.id, payload);
    res.status(201).json({ file });
  }

  async function deleteFile(req, res) {
    const result = await service.softDeleteFile(req.supabase, req.params.workspaceId, req.params.fileId);
    res.status(200).json(result);
  }

  async function listExports(req, res) {
    const exportsList = await service.listExports(req.supabase, req.user.id);
    res.status(200).json({ exports: exportsList });
  }

  async function createExport(req, res) {
    const payload = validateExportCreate(req.body);
    const exportJob = await service.createExportJob(req.supabase, req.user.id, payload, mailService);
    res.status(201).json({ exportJob });
  }

  async function getDeletion(req, res) {
    const deletion = await service.getDeletionStatus(req.supabase, req.user.id);
    res.status(200).json({ deletion });
  }

  async function scheduleDeletion(req, res) {
    const payload = validateDeletionCreate(req.body);
    const deletion = await service.scheduleDeletion(req.supabase, req.user.id, payload, {
      graceDays: req.app.locals.accountDeletionGraceDays,
    });
    res.status(201).json({ deletion });
  }

  async function cancelDeletion(req, res) {
    const deletion = await service.cancelDeletion(req.supabase, req.user.id);
    res.status(200).json({ deletion });
  }

  return {
    search,
    listFiles,
    createUploadUrl,
    getDownloadUrl,
    createFile,
    deleteFile,
    listExports,
    createExport,
    getDeletion,
    scheduleDeletion,
    cancelDeletion,
  };
}

module.exports = { createFindControlController };
