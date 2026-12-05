const { AppError } = require('../middleware/errorHandler');
const { isValidUuid } = require('../middleware/authorize');

const ALLOWED_CREATE = new Set(['label', 'checked', 'position', 'linked_task_id']);
const ALLOWED_PATCH = new Set(['label', 'checked', 'position', 'linked_task_id']);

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

function validateChecklistCreate(body) {
  assertObjectBody(body);
  rejectUnknown(body, ALLOWED_CREATE);

  if (typeof body.label !== 'string' || body.label.trim().length < 1 || body.label.trim().length > 300) {
    throw new AppError(422, 'validation_failed', 'label must be a string between 1 and 300 characters.');
  }

  const payload = { label: body.label.trim() };

  if (body.checked !== undefined) {
    if (typeof body.checked !== 'boolean') {
      throw new AppError(422, 'validation_failed', 'checked must be a boolean.');
    }
    payload.checked = body.checked;
  }

  if (body.position !== undefined) {
    if (typeof body.position !== 'number' || !Number.isInteger(body.position) || body.position < 0) {
      throw new AppError(422, 'validation_failed', 'position must be a non-negative integer.');
    }
    payload.position = body.position;
  }

  if (body.linked_task_id !== undefined) {
    if (body.linked_task_id !== null && !isValidUuid(body.linked_task_id)) {
      throw new AppError(422, 'validation_failed', 'linked_task_id must be a valid UUID or null.');
    }
    payload.linked_task_id = body.linked_task_id;
  }

  return payload;
}

function validateChecklistPatch(body) {
  assertObjectBody(body);
  rejectUnknown(body, ALLOWED_PATCH);

  const updates = {};

  if (body.label !== undefined) {
    if (typeof body.label !== 'string' || body.label.trim().length < 1 || body.label.trim().length > 300) {
      throw new AppError(422, 'validation_failed', 'label must be a string between 1 and 300 characters.');
    }
    updates.label = body.label.trim();
  }

  if (body.checked !== undefined) {
    if (typeof body.checked !== 'boolean') {
      throw new AppError(422, 'validation_failed', 'checked must be a boolean.');
    }
    updates.checked = body.checked;
  }

  if (body.position !== undefined) {
    if (typeof body.position !== 'number' || !Number.isInteger(body.position) || body.position < 0) {
      throw new AppError(422, 'validation_failed', 'position must be a non-negative integer.');
    }
    updates.position = body.position;
  }

  if (body.linked_task_id !== undefined) {
    if (body.linked_task_id !== null && !isValidUuid(body.linked_task_id)) {
      throw new AppError(422, 'validation_failed', 'linked_task_id must be a valid UUID or null.');
    }
    updates.linked_task_id = body.linked_task_id;
  }

  if (Object.keys(updates).length === 0) {
    throw new AppError(422, 'validation_failed', 'At least one valid checklist field must be provided.');
  }

  return updates;
}

module.exports = {
  validateChecklistCreate,
  validateChecklistPatch,
};
