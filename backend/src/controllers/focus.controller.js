const focusService = require('../services/focus.service');
const { validateFocusCreate, validateFocusPatch } = require('../validators/focus.validator');
const { AppError } = require('../middleware/errorHandler');

const ALLOWED_STATUSES = new Set(['active', 'paused', 'completed', 'abandoned']);

function createFocusController(service = focusService) {
  async function list(req, res) {
    const filters = {};
    if (req.query?.mine === 'true') {
      filters.mine = true;
    }
    if (req.query?.status !== undefined) {
      if (!ALLOWED_STATUSES.has(req.query.status)) {
        throw new AppError(400, 'invalid_query', 'status filter is invalid.');
      }
      filters.status = req.query.status;
    }
    const sessions = await service.listFocusSessions(req.supabase, req.params.workspaceId, req.user.id, filters);
    res.status(200).json({ sessions });
  }

  async function create(req, res) {
    const payload = validateFocusCreate(req.body);
    const session = await service.createFocusSession(
      req.supabase,
      req.params.workspaceId,
      req.user.id,
      payload
    );
    res.status(201).json({ session });
  }

  async function patch(req, res) {
    const updates = validateFocusPatch(req.body);
    const session = await service.updateFocusSession(
      req.supabase,
      req.params.workspaceId,
      req.params.sessionId,
      req.user.id,
      updates
    );
    res.status(200).json({ session });
  }

  return { list, create, patch };
}

module.exports = { createFocusController };
