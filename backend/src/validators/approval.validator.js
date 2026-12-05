const { AppError } = require('../middleware/errorHandler');
const { isValidUuid } = require('../middleware/authorize');

const TARGET_TYPES = new Set(['task', 'note']);
const DECISION_STATUSES = new Set(['approved', 'rejected']);

function assertObjectBody(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new AppError(400, 'bad_request', 'Request body must be a JSON object.');
  }
}

function validateApprovalCreate(body) {
  assertObjectBody(body);

  if (typeof body.target_type !== 'string' || !TARGET_TYPES.has(body.target_type)) {
    throw new AppError(422, 'validation_failed', 'target_type must be one of: task, note.');
  }
  if (!isValidUuid(body.target_id)) {
    throw new AppError(422, 'validation_failed', 'target_id must be a valid UUID.');
  }

  const payload = {
    target_type: body.target_type,
    target_id: body.target_id,
  };

  if (body.approver_id !== undefined) {
    if (body.approver_id !== null && !isValidUuid(body.approver_id)) {
      throw new AppError(422, 'validation_failed', 'approver_id must be a valid UUID or null.');
    }
    payload.approver_id = body.approver_id;
  }

  if (body.note !== undefined) {
    if (body.note !== null && (typeof body.note !== 'string' || body.note.length > 2000)) {
      throw new AppError(422, 'validation_failed', 'note must be a string of at most 2000 characters or null.');
    }
    payload.note = body.note;
  }

  return payload;
}

function validateApprovalDecision(body) {
  assertObjectBody(body);

  if (typeof body.status !== 'string' || !DECISION_STATUSES.has(body.status)) {
    throw new AppError(422, 'validation_failed', 'status must be one of: approved, rejected.');
  }

  const updates = { status: body.status };

  if (body.note !== undefined) {
    if (body.note !== null && (typeof body.note !== 'string' || body.note.length > 2000)) {
      throw new AppError(422, 'validation_failed', 'note must be a string of at most 2000 characters or null.');
    }
    updates.note = body.note;
  }

  return updates;
}

module.exports = {
  validateApprovalCreate,
  validateApprovalDecision,
};
