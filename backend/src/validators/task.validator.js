const { AppError } = require('../middleware/errorHandler');
const { isValidUuid } = require('../middleware/authorize');

const ALLOWED_CREATE = new Set(['title', 'description', 'status', 'priority', 'kind', 'duration_minutes', 'metadata', 'due_at', 'position', 'board_id', 'column_id', 'assigned_to']);
const ALLOWED_PATCH = new Set(['title', 'description', 'status', 'priority', 'kind', 'duration_minutes', 'metadata', 'due_at', 'position', 'board_id', 'column_id', 'assigned_to']);
const STATUSES = new Set(['inbox', 'todo', 'in_progress', 'done', 'archived']);
const PRIORITIES = new Set(['low', 'medium', 'high', 'urgent']);
const KINDS = new Set(['task', 'focus', 'meeting', 'deadline']);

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
  if (typeof value !== 'string' || value.trim().length < 1 || value.trim().length > 240) {
    throw new AppError(422, 'validation_failed', 'title must be a string between 1 and 240 characters.');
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
function validateEnum(value, field, allowed) {
  if (typeof value !== 'string' || !allowed.has(value)) {
    throw new AppError(422, 'validation_failed', `${field} must be one of: ${Array.from(allowed).join(', ')}.`);
  }
  return value;
}
function validateOptionalUuid(value, field) {
  if (value === null) return null;
  if (!isValidUuid(value)) {
    throw new AppError(422, 'validation_failed', `${field} must be a valid UUID or null.`);
  }
  return value;
}
function validateDueAt(value) {
  if (value === null) return null;
  if (typeof value !== 'string' || Number.isNaN(Date.parse(value))) {
    throw new AppError(422, 'validation_failed', 'due_at must be a valid ISO-8601 timestamp or null.');
  }
  return value;
}
function validatePosition(value) {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
    throw new AppError(422, 'validation_failed', 'position must be a non-negative integer.');
  }
  return value;
}
function validateDurationMinutes(value) {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 5 || value > 480) {
    throw new AppError(422, 'validation_failed', 'duration_minutes must be an integer between 5 and 480.');
  }
  return value;
}
function validateMetadata(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new AppError(422, 'validation_failed', 'metadata must be a JSON object.');
  }
  if (value.meeting_url !== undefined && value.meeting_url !== null) {
    if (typeof value.meeting_url !== 'string' || value.meeting_url.length > 500) {
      throw new AppError(422, 'validation_failed', 'metadata.meeting_url must be a string of at most 500 characters.');
    }
  }
  if (value.location !== undefined && value.location !== null && typeof value.location !== 'string') {
    throw new AppError(422, 'validation_failed', 'metadata.location must be a string.');
  }
  if (value.deliverable !== undefined && value.deliverable !== null && typeof value.deliverable !== 'string') {
    throw new AppError(422, 'validation_failed', 'metadata.deliverable must be a string.');
  }
  if (value.linked_note_id !== undefined && value.linked_note_id !== null && !isValidUuid(value.linked_note_id)) {
    throw new AppError(422, 'validation_failed', 'metadata.linked_note_id must be a valid UUID or null.');
  }
  if (
    value.reminder_minutes !== undefined &&
    value.reminder_minutes !== null &&
    (!Number.isInteger(value.reminder_minutes) || ![0, 15, 60, 1440].includes(value.reminder_minutes))
  ) {
    throw new AppError(422, 'validation_failed', 'metadata.reminder_minutes must be 0, 15, 60, 1440, or null.');
  }
  return value;
}

function normalizeTaskPayload(source, isCreate) {
  const payload = {};
  if (isCreate) {
    payload.title = validateTitle(source.title);
  } else if (source.title !== undefined) {
    payload.title = validateTitle(source.title);
  }
  if (source.description !== undefined) payload.description = validateOptionalText(source.description, 'description', 10000);
  if (source.status !== undefined) payload.status = validateEnum(source.status, 'status', STATUSES);
  if (source.priority !== undefined) payload.priority = validateEnum(source.priority, 'priority', PRIORITIES);
  if (source.kind !== undefined) payload.kind = validateEnum(source.kind, 'kind', KINDS);
  if (source.duration_minutes !== undefined) payload.duration_minutes = validateDurationMinutes(source.duration_minutes);
  if (source.metadata !== undefined) payload.metadata = validateMetadata(source.metadata);
  if (source.due_at !== undefined) payload.due_at = validateDueAt(source.due_at);
  if (source.position !== undefined) payload.position = validatePosition(source.position);
  if (source.board_id !== undefined) payload.board_id = validateOptionalUuid(source.board_id, 'board_id');
  if (source.column_id !== undefined) payload.column_id = validateOptionalUuid(source.column_id, 'column_id');
  if (source.assigned_to !== undefined) payload.assigned_to = validateOptionalUuid(source.assigned_to, 'assigned_to');

  // enforce same constraint shape as DB for clearer 422s
  if (payload.column_id && payload.board_id === null) {
    throw new AppError(422, 'validation_failed', 'column_id requires board_id.');
  }
  return payload;
}

function validateTaskCreate(body) {
  assertObjectBody(body);
  rejectUnknown(body, ALLOWED_CREATE);
  const payload = normalizeTaskPayload(body, true);
  if (payload.column_id && !payload.board_id) {
    throw new AppError(422, 'validation_failed', 'board_id is required when column_id is provided.');
  }
  return payload;
}
function validateTaskPatch(body) {
  assertObjectBody(body);
  rejectUnknown(body, ALLOWED_PATCH);
  const payload = normalizeTaskPayload(body, false);
  if (Object.keys(payload).length === 0) {
    throw new AppError(422, 'validation_failed', 'At least one valid task field must be provided.');
  }
  return payload;
}

module.exports = { validateTaskCreate, validateTaskPatch };
