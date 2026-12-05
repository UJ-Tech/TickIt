const { AppError } = require('../middleware/errorHandler');
const { isValidUuid } = require('../middleware/authorize');

const PLATFORMS = new Set(['ios', 'android', 'web']);
const CHANNEL_KINDS = new Set(['topic', 'dm', 'announcement']);

function assertObjectBody(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new AppError(400, 'bad_request', 'Request body must be a JSON object.');
  }
}

function validateDeviceRegister(body) {
  assertObjectBody(body);

  if (typeof body.push_token !== 'string' || body.push_token.trim().length < 8 || body.push_token.trim().length > 512) {
    throw new AppError(422, 'validation_failed', 'push_token must be between 8 and 512 characters.');
  }
  if (typeof body.platform !== 'string' || !PLATFORMS.has(body.platform)) {
    throw new AppError(422, 'validation_failed', 'platform must be one of: ios, android, web.');
  }

  const payload = {
    push_token: body.push_token.trim(),
    platform: body.platform,
  };

  if (body.device_name !== undefined) {
    if (body.device_name !== null && (typeof body.device_name !== 'string' || body.device_name.length > 120)) {
      throw new AppError(422, 'validation_failed', 'device_name must be a string of at most 120 characters or null.');
    }
    payload.device_name = body.device_name;
  }

  return payload;
}

function validateChannelCreate(body) {
  assertObjectBody(body);

  if (typeof body.name !== 'string' || body.name.trim().length < 1 || body.name.trim().length > 80) {
    throw new AppError(422, 'validation_failed', 'name must be a string between 1 and 80 characters.');
  }

  const payload = {
    name: body.name.trim(),
    kind: 'topic',
  };

  if (body.kind !== undefined) {
    if (typeof body.kind !== 'string' || !CHANNEL_KINDS.has(body.kind)) {
      throw new AppError(422, 'validation_failed', 'kind must be one of: topic, dm, announcement.');
    }
    payload.kind = body.kind;
  }

  if (body.description !== undefined) {
    if (body.description !== null && (typeof body.description !== 'string' || body.description.length > 500)) {
      throw new AppError(422, 'validation_failed', 'description must be a string of at most 500 characters or null.');
    }
    payload.description = body.description;
  }

  return payload;
}

function validateMessageCreate(body) {
  assertObjectBody(body);

  if (typeof body.body !== 'string' || body.body.trim().length < 1 || body.body.trim().length > 4000) {
    throw new AppError(422, 'validation_failed', 'body must be a string between 1 and 4000 characters.');
  }

  const payload = { body: body.body.trim() };

  for (const field of ['parent_message_id', 'linked_task_id', 'linked_note_id']) {
    if (body[field] !== undefined) {
      if (body[field] !== null && !isValidUuid(body[field])) {
        throw new AppError(422, 'validation_failed', `${field} must be a valid UUID or null.`);
      }
      payload[field] = body[field];
    }
  }

  return payload;
}

module.exports = {
  validateDeviceRegister,
  validateChannelCreate,
  validateMessageCreate,
};
