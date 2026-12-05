const { AppError } = require('../middleware/errorHandler');
const { isValidUuid } = require('../middleware/authorize');

const SESSION_STATUSES = new Set(['active', 'paused', 'completed', 'abandoned']);

function assertObjectBody(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new AppError(400, 'bad_request', 'Request body must be a JSON object.');
  }
}

function validateFocusCreate(body) {
  assertObjectBody(body);

  const payload = {};

  if (body.task_id !== undefined) {
    if (body.task_id !== null && !isValidUuid(body.task_id)) {
      throw new AppError(422, 'validation_failed', 'task_id must be a valid UUID or null.');
    }
    payload.task_id = body.task_id;
  }

  if (body.planned_minutes !== undefined) {
    if (
      typeof body.planned_minutes !== 'number' ||
      !Number.isInteger(body.planned_minutes) ||
      body.planned_minutes < 1 ||
      body.planned_minutes > 240
    ) {
      throw new AppError(422, 'validation_failed', 'planned_minutes must be an integer between 1 and 240.');
    }
    payload.planned_minutes = body.planned_minutes;
  }

  return payload;
}

function validateFocusPatch(body) {
  assertObjectBody(body);

  const updates = {};

  if (body.status !== undefined) {
    if (typeof body.status !== 'string' || !SESSION_STATUSES.has(body.status)) {
      throw new AppError(422, 'validation_failed', 'status must be one of: active, paused, completed, abandoned.');
    }
    updates.status = body.status;
  }

  if (body.actual_seconds !== undefined) {
    if (typeof body.actual_seconds !== 'number' || !Number.isInteger(body.actual_seconds) || body.actual_seconds < 0) {
      throw new AppError(422, 'validation_failed', 'actual_seconds must be a non-negative integer.');
    }
    updates.actual_seconds = body.actual_seconds;
  }

  if (body.ended_at !== undefined) {
    if (body.ended_at !== null && (typeof body.ended_at !== 'string' || Number.isNaN(Date.parse(body.ended_at)))) {
      throw new AppError(422, 'validation_failed', 'ended_at must be a valid ISO-8601 timestamp or null.');
    }
    updates.ended_at = body.ended_at;
  }

  if (Object.keys(updates).length === 0) {
    throw new AppError(422, 'validation_failed', 'At least one valid focus session field must be provided.');
  }

  return updates;
}

module.exports = {
  validateFocusCreate,
  validateFocusPatch,
};
