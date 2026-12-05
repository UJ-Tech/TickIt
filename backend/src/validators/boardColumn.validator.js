const { AppError } = require('../middleware/errorHandler');

const ALLOWED_CREATE = new Set(['title', 'position']);
const ALLOWED_PATCH = new Set(['title', 'position']);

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
function validateTitle(value) {
  if (typeof value !== 'string' || value.trim().length < 1 || value.trim().length > 80) {
    throw new AppError(422, 'validation_failed', 'title must be a string between 1 and 80 characters.');
  }
  return value.trim();
}
function validatePosition(value) {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
    throw new AppError(422, 'validation_failed', 'position must be a non-negative integer.');
  }
  return value;
}

function validateColumnCreate(body) {
  assertObjectBody(body);
  rejectUnknown(body, ALLOWED_CREATE);
  const payload = { title: validateTitle(body.title) };
  if (body.position !== undefined) payload.position = validatePosition(body.position);
  return payload;
}
function validateColumnPatch(body) {
  assertObjectBody(body);
  rejectUnknown(body, ALLOWED_PATCH);
  const updates = {};
  if (body.title !== undefined) updates.title = validateTitle(body.title);
  if (body.position !== undefined) updates.position = validatePosition(body.position);
  if (Object.keys(updates).length === 0) {
    throw new AppError(422, 'validation_failed', 'At least one valid column field must be provided.');
  }
  return updates;
}

module.exports = { validateColumnCreate, validateColumnPatch };
