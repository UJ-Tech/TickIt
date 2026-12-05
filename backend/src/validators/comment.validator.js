const { AppError } = require('../middleware/errorHandler');
const { isValidUuid } = require('../middleware/authorize');

const ALLOWED_CREATE = new Set(['content', 'parent_comment_id']);
const ALLOWED_PATCH = new Set(['content']);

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

function validateCommentCreate(body) {
  assertObjectBody(body);
  rejectUnknown(body, ALLOWED_CREATE);
  if (typeof body.content !== 'string' || body.content.trim().length < 1 || body.content.trim().length > 4000) {
    throw new AppError(422, 'validation_failed', 'content must be a string between 1 and 4000 characters.');
  }
  const payload = { content: body.content.trim() };
  if (body.parent_comment_id !== undefined) {
    if (body.parent_comment_id === null) {
      payload.parent_comment_id = null;
    } else if (!isValidUuid(body.parent_comment_id)) {
      throw new AppError(422, 'validation_failed', 'parent_comment_id must be a valid UUID or null.');
    } else {
      payload.parent_comment_id = body.parent_comment_id;
    }
  }
  return payload;
}

function validateCommentPatch(body) {
  assertObjectBody(body);
  rejectUnknown(body, ALLOWED_PATCH);
  const updates = {};
  if (body.content !== undefined) {
    if (typeof body.content !== 'string' || body.content.trim().length < 1 || body.content.trim().length > 4000) {
      throw new AppError(422, 'validation_failed', 'content must be a string between 1 and 4000 characters.');
    }
    updates.content = body.content.trim();
  }
  if (Object.keys(updates).length === 0) {
    throw new AppError(422, 'validation_failed', 'At least one valid comment field must be provided.');
  }
  return updates;
}

module.exports = { validateCommentCreate, validateCommentPatch };
