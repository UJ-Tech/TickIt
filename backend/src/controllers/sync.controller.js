const syncService = require('../services/sync.service');
const { validateSyncPush, validateConflictResolve } = require('../validators/sync.validator');
const { AppError } = require('../middleware/errorHandler');

function parsePositiveInt(val, fallback, max) {
  if (val === undefined) return fallback;
  const num = Number(val);
  if (!Number.isInteger(num) || num < 0 || num > max) {
    throw new AppError(400, 'invalid_query', `Query parameter must be an integer between 0 and ${max}.`);
  }
  return num;
}

function createSyncController(service = syncService) {
  async function push(req, res) {
    const { operations } = validateSyncPush(req.body);
    const results = await service.pushChanges(req.supabase, req.params.workspaceId, req.user.id, operations);
    res.status(200).json({ results });
  }

  async function pull(req, res) {
    const cursor = parsePositiveInt(req.query?.cursor, 0, Number.MAX_SAFE_INTEGER);
    const limit = parsePositiveInt(req.query?.limit, 100, 500) || 100;
    const data = await service.pullChanges(req.supabase, req.params.workspaceId, { cursor, limit });
    res.status(200).json(data);
  }

  async function conflicts(req, res) {
    const status = req.query?.status;
    if (status !== undefined && status !== 'open' && status !== 'resolved') {
      throw new AppError(400, 'invalid_query', 'status must be open or resolved.');
    }
    const items = await service.listConflicts(req.supabase, req.params.workspaceId, { status: status || 'open' });
    res.status(200).json({ conflicts: items });
  }

  async function resolveConflict(req, res) {
    const payload = validateConflictResolve(req.body);
    const result = await service.resolveConflict(
      req.supabase,
      req.params.workspaceId,
      req.params.conflictId,
      req.user.id,
      payload
    );
    res.status(200).json(result);
  }

  async function audit(req, res) {
    const limit = parsePositiveInt(req.query?.limit, 50, 200) || 50;
    const logs = await service.listAuditLogs(req.supabase, req.params.workspaceId, { limit });
    res.status(200).json({ logs });
  }

  return {
    push,
    pull,
    conflicts,
    resolveConflict,
    audit,
  };
}

module.exports = { createSyncController };
