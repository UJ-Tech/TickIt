const { AppError } = require('../middleware/errorHandler');

const ALLOWED_CREATE = new Set(['title', 'content']);
const ALLOWED_PATCH = new Set(['title', 'content']);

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

function validateNoteCreate(body) {
  assertObjectBody(body);
  rejectUnknown(body, ALLOWED_CREATE);
  if (typeof body.title !== 'string' || body.title.trim().length < 1 || body.title.trim().length > 200) {
    throw new AppError(422, 'validation_failed', 'title must be a string between 1 and 200 characters.');
  }
  const payload = { title: body.title.trim() };
  if (body.content !== undefined) {
    if (typeof body.content !== 'string') {
      throw new AppError(422, 'validation_failed', 'content must be a string.');
    }
    payload.content = body.content;
  }
  return payload;
}

function validateNotePatch(body) {
  assertObjectBody(body);
  rejectUnknown(body, ALLOWED_PATCH);
  const updates = {};
  if (body.title !== undefined) {
    if (typeof body.title !== 'string' || body.title.trim().length < 1 || body.title.trim().length > 200) {
      throw new AppError(422, 'validation_failed', 'title must be a string between 1 and 200 characters.');
    }
    updates.title = body.title.trim();
  }
  if (body.content !== undefined) {
    if (typeof body.content !== 'string') {
      throw new AppError(422, 'validation_failed', 'content must be a string.');
    }
    updates.content = body.content;
  }
  if (Object.keys(updates).length === 0) {
    throw new AppError(422, 'validation_failed', 'At least one valid note field must be provided.');
  }
  return updates;
}

module.exports = { validateNoteCreate, validateNotePatch };
