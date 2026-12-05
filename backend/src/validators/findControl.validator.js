const { AppError } = require('../middleware/errorHandler');
const { isValidUuid } = require('../middleware/authorize');

const EXPORT_FORMATS = new Set(['json', 'markdown', 'csv']);
const MAX_FILE_BYTES = 15 * 1024 * 1024; // 15 MB
const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/heic',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
  'text/markdown',
  'application/rtf',
]);

function assertObjectBody(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new AppError(400, 'bad_request', 'Request body must be a JSON object.');
  }
}

function validateSearchQuery(query) {
  const raw = typeof query?.q === 'string' ? query.q.trim() : '';
  if (raw.length < 1 || raw.length > 120) {
    throw new AppError(422, 'validation_failed', 'q query parameter must be between 1 and 120 characters.');
  }

  let limit = 20;
  if (query?.limit !== undefined) {
    const parsed = Number(query.limit);
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 50) {
      throw new AppError(422, 'validation_failed', 'limit must be an integer between 1 and 50.');
    }
    limit = parsed;
  }

  return { q: raw, limit };
}

function validateFileMeta(body) {
  assertObjectBody(body);

  if (typeof body.file_name !== 'string' || body.file_name.trim().length < 1 || body.file_name.trim().length > 255) {
    throw new AppError(422, 'validation_failed', 'file_name must be between 1 and 255 characters.');
  }
  const mime = typeof body.mime_type === 'string' ? body.mime_type.trim().toLowerCase() : '';
  if (!ALLOWED_MIME_TYPES.has(mime)) {
    throw new AppError(422, 'validation_failed', 'Only images, PDFs, and document files are allowed.');
  }
  if (typeof body.size_bytes !== 'number' || !Number.isInteger(body.size_bytes) || body.size_bytes < 0 || body.size_bytes > MAX_FILE_BYTES) {
    throw new AppError(422, 'validation_failed', 'size_bytes must be an integer between 0 and 15728640 (15 MB).');
  }

  return {
    file_name: body.file_name.trim(),
    mime_type: mime,
    size_bytes: body.size_bytes,
  };
}

function validateFileUploadUrl(body) {
  return validateFileMeta(body);
}

function validateFileCreate(body) {
  const base = validateFileMeta(body);
  if (typeof body.storage_path !== 'string' || body.storage_path.trim().length < 1 || body.storage_path.trim().length > 500) {
    throw new AppError(422, 'validation_failed', 'storage_path must be between 1 and 500 characters.');
  }

  const payload = {
    ...base,
    storage_path: body.storage_path.trim(),
  };

  for (const field of ['task_id', 'note_id']) {
    if (body[field] !== undefined) {
      if (body[field] !== null && !isValidUuid(body[field])) {
        throw new AppError(422, 'validation_failed', `${field} must be a valid UUID or null.`);
      }
      payload[field] = body[field];
    }
  }

  return payload;
}

function validateExportCreate(body) {
  if (body === undefined || body === null) {
    return { format: 'json' };
  }
  assertObjectBody(body);

  const format = body.format === undefined ? 'json' : body.format;
  if (typeof format !== 'string' || !EXPORT_FORMATS.has(format)) {
    throw new AppError(422, 'validation_failed', 'format must be one of: json, markdown, csv.');
  }

  return { format };
}

function validateDeletionCreate(body) {
  if (body === undefined || body === null) {
    return { reason: null };
  }
  assertObjectBody(body);

  if (body.reason !== undefined && body.reason !== null) {
    if (typeof body.reason !== 'string' || body.reason.length > 500) {
      throw new AppError(422, 'validation_failed', 'reason must be a string of at most 500 characters or null.');
    }
    return { reason: body.reason.trim() || null };
  }

  return { reason: null };
}

module.exports = {
  MAX_FILE_BYTES,
  ALLOWED_MIME_TYPES,
  validateSearchQuery,
  validateFileUploadUrl,
  validateFileCreate,
  validateExportCreate,
  validateDeletionCreate,
};
