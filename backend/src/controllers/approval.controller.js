const approvalService = require('../services/approval.service');
const { validateApprovalCreate, validateApprovalDecision } = require('../validators/approval.validator');
const { AppError } = require('../middleware/errorHandler');

const ALLOWED_STATUSES = new Set(['pending', 'approved', 'rejected']);

function createApprovalController(service = approvalService) {
  async function list(req, res) {
    const filters = {};
    if (req.query?.status !== undefined) {
      if (!ALLOWED_STATUSES.has(req.query.status)) {
        throw new AppError(400, 'invalid_query', 'status filter must be one of: pending, approved, rejected.');
      }
      filters.status = req.query.status;
    }
    const approvals = await service.listApprovals(req.supabase, req.params.workspaceId, filters);
    res.status(200).json({ approvals });
  }

  async function create(req, res) {
    const payload = validateApprovalCreate(req.body);
    const approval = await service.createApproval(
      req.supabase,
      req.params.workspaceId,
      req.user.id,
      payload
    );
    res.status(201).json({ approval });
  }

  async function decide(req, res) {
    const decision = validateApprovalDecision(req.body);
    const approval = await service.decideApproval(
      req.supabase,
      req.params.workspaceId,
      req.params.approvalId,
      req.user.id,
      req.membership,
      decision
    );
    res.status(200).json({ approval });
  }

  return { list, create, decide };
}

module.exports = { createApprovalController };
