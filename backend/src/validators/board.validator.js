const { AppError } = require('../middleware/errorHandler');

const ALLOWED_BOARD_CREATE = new Set(['title', 'description', 'kind']);
const ALLOWED_BOARD_PATCH = new Set(['title', 'description', 'kind']);
const BOARD_KINDS = new Set(['kanban', 'matrix', 'list']);

function assertObjectBody(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new AppError(400, 'bad_request', 'Request body must be a JSON object.');
  }
}
function rejectUnknown(body, allowed) {
  const unknown = Object.keys(body).filter((k) => !allowed.has(k));
  if (unknown.length > 0) {
    throw new AppError(422, 'validation_failed', `Unknown or protected fields are not allowed: ${unknown.join(', ')}.`);
  }
}
function validateTitle(value, max = 120) {
  if (typeof value !== 'string' || value.trim().length < 1 || value.trim().length > max) {
    throw new AppError(422, 'validation_failed', `title must be a string between 1 and ${max} characters.`);
  }
  return value.trim();
}
function validateOptionalText(value, field, max) {
  if (value === null) return null;
  if (typeof value !== 'string' || value.length > max) {
    throw new AppError(422, 'validation_failed', `${field} must be a string of at most ${max} characters or null.`);
  }
  return value;
}

function validateBoardCreate(body) {
  assertObjectBody(body);
  rejectUnknown(body, ALLOWED_BOARD_CREATE);
  const title = validateTitle(body.title, 120);
  const payload = { title };
  if (body.description !== undefined) payload.description = validateOptionalText(body.description, 'description', 5000);
  if (body.kind !== undefined) {
    if (typeof body.kind !== 'string' || !BOARD_KINDS.has(body.kind)) {
      throw new AppError(422, 'validation_failed', 'kind must be one of: kanban, matrix, list.');
    }
    payload.kind = body.kind;
  }
  return payload;
}

function validateBoardPatch(body) {
  assertObjectBody(body);
  rejectUnknown(body, ALLOWED_BOARD_PATCH);
  const updates = {};
  if (body.title !== undefined) updates.title = validateTitle(body.title, 120);
  if (body.description !== undefined) updates.description = validateOptionalText(body.description, 'description', 5000);
  if (body.kind !== undefined) {
    if (typeof body.kind !== 'string' || !BOARD_KINDS.has(body.kind)) {
      throw new AppError(422, 'validation_failed', 'kind must be one of: kanban, matrix, list.');
    }
    updates.kind = body.kind;
  }
  if (Object.keys(updates).length === 0) {
    throw new AppError(422, 'validation_failed', 'At least one valid board field must be provided.');
  }
  return updates;
}

module.exports = { validateBoardCreate, validateBoardPatch };
