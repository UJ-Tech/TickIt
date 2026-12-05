const { AppError } = require('../middleware/errorHandler');

const INVITE_ROLES = new Set(['admin', 'member', 'guest']);
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function assertObjectBody(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new AppError(400, 'bad_request', 'Request body must be a JSON object.');
  }
}

function validateInviteCreate(body) {
  assertObjectBody(body);

  if (typeof body.email !== 'string' || !EMAIL_REGEX.test(body.email.trim().toLowerCase())) {
    throw new AppError(422, 'validation_failed', 'A valid email address is required.');
  }

  let role = 'member';
  if (body.role !== undefined) {
    if (typeof body.role !== 'string' || !INVITE_ROLES.has(body.role)) {
      throw new AppError(422, 'validation_failed', 'role must be one of: admin, member, guest.');
    }
    role = body.role;
  }

  let expiresInDays = 7;
  if (body.expiresInDays !== undefined) {
    if (
      typeof body.expiresInDays !== 'number' ||
      !Number.isInteger(body.expiresInDays) ||
      body.expiresInDays < 1 ||
      body.expiresInDays > 30
    ) {
      throw new AppError(422, 'validation_failed', 'expiresInDays must be an integer between 1 and 30.');
    }
    expiresInDays = body.expiresInDays;
  }

  return {
    email: body.email.trim().toLowerCase(),
    role,
    expiresInDays,
  };
}

function validateInviteAccept(body) {
  assertObjectBody(body);

  if (typeof body.token !== 'string' || body.token.trim().length < 16) {
    throw new AppError(422, 'validation_failed', 'A valid invite token is required.');
  }

  return {
    token: body.token.trim(),
  };
}

module.exports = {
  validateInviteCreate,
  validateInviteAccept,
};
