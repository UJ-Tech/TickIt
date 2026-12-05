const checklistService = require('../services/checklist.service');
const { validateChecklistCreate, validateChecklistPatch } = require('../validators/checklist.validator');

function createChecklistController(service = checklistService) {
  async function list(req, res) {
    const items = await service.listChecklistItems(req.supabase, req.params.workspaceId, req.params.noteId);
    res.status(200).json({ items });
  }

  async function create(req, res) {
    const payload = validateChecklistCreate(req.body);
    const item = await service.createChecklistItem(
      req.supabase,
      req.params.workspaceId,
      req.params.noteId,
      req.user.id,
      payload
    );
    res.status(201).json({ item });
  }

  async function patch(req, res) {
    const updates = validateChecklistPatch(req.body);
    const item = await service.updateChecklistItem(
      req.supabase,
      req.params.workspaceId,
      req.params.noteId,
      req.params.itemId,
      updates
    );
    res.status(200).json({ item });
  }

  async function softDelete(req, res) {
    const result = await service.softDeleteChecklistItem(
      req.supabase,
      req.params.workspaceId,
      req.params.noteId,
      req.params.itemId
    );
    res.status(200).json(result);
  }

  return { list, create, patch, softDelete };
}

module.exports = { createChecklistController };
