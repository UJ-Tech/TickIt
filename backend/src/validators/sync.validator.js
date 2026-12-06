const { AppError } = require('../middleware/errorHandler');
const { isValidUuid } = require('../middleware/authorize');

const ENTITY_TYPES = new Set(['task', 'note', 'board', 'board_column', 'note_checklist', 'approval', 'task_comment']);
const OPERATIONS = new Set(['upsert', 'delete']);
const RESOLUTIONS = new Set(['keep_mine', 'keep_theirs', 'keep_both']);

function assertObjectBody(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new AppError(400, 'bad_request', 'Request body must be a JSON object.');
  }
}

function validateSyncPush(body) {
  assertObjectBody(body);

  if (!Array.isArray(body.operations) || body.operations.length === 0 || body.operations.length > 100) {
    throw new AppError(422, 'validation_failed', 'operations must be a non-empty array of at most 100 items.');
  }

  const operations = body.operations.map((op, index) => {
    if (!op || typeof op !== 'object' || Array.isArray(op)) {
      throw new AppError(422, 'validation_failed', `operations[${index}] must be an object.`);
    }
    if (typeof op.idempotency_key !== 'string' || op.idempotency_key.trim().length < 8 || op.idempotency_key.trim().length > 128) {
      throw new AppError(422, 'validation_failed', `operations[${index}].idempotency_key must be 8-128 characters.`);
    }
    if (typeof op.entity_type !== 'string' || !ENTITY_TYPES.has(op.entity_type)) {
      throw new AppError(422, 'validation_failed', `operations[${index}].entity_type is invalid.`);
    }
    if (typeof op.operation !== 'string' || !OPERATIONS.has(op.operation)) {
      throw new AppError(422, 'validation_failed', `operations[${index}].operation must be upsert or delete.`);
    }
    if (op.entity_id !== undefined && op.entity_id !== null && !isValidUuid(op.entity_id)) {
      throw new AppError(422, 'validation_failed', `operations[${index}].entity_id must be a valid UUID.`);
    }
    if (op.operation === 'delete' && !op.entity_id) {
      throw new AppError(422, 'validation_failed', `operations[${index}].entity_id is required for delete.`);
    }
    if (op.base_version !== undefined) {
      if (typeof op.base_version !== 'number' || !Number.isInteger(op.base_version) || op.base_version < 1) {
        throw new AppError(422, 'validation_failed', `operations[${index}].base_version must be a positive integer.`);
      }
    }
    if (op.operation === 'upsert' && (!op.payload || typeof op.payload !== 'object' || Array.isArray(op.payload))) {
      throw new AppError(422, 'validation_failed', `operations[${index}].payload must be a JSON object.`);
    }

    return {
      idempotency_key: op.idempotency_key.trim(),
      entity_type: op.entity_type,
      entity_id: op.entity_id || null,
      operation: op.operation,
      base_version: op.base_version,
      payload: op.payload || {},
    };
  });

  return { operations };
}

function validateConflictResolve(body) {
  assertObjectBody(body);

  if (typeof body.resolution !== 'string' || !RESOLUTIONS.has(body.resolution)) {
    throw new AppError(422, 'validation_failed', 'resolution must be one of: keep_mine, keep_theirs, keep_both.');
  }

  const result = { resolution: body.resolution };

  if (body.merged_payload !== undefined) {
    if (!body.merged_payload || typeof body.merged_payload !== 'object' || Array.isArray(body.merged_payload)) {
      throw new AppError(422, 'validation_failed', 'merged_payload must be a JSON object.');
    }
    result.merged_payload = body.merged_payload;
  }

  return result;
}

module.exports = {
  validateSyncPush,
  validateConflictResolve,
};
