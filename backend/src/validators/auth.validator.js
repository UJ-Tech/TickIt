const { AppError } = require('../middleware/errorHandler');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 8;

function normalizeEmail(email) {
  if (typeof email !== 'string') {
    return '';
  }
  return email.trim().toLowerCase();
}

function validateEmail(email) {
  const normalized = normalizeEmail(email);
  if (!normalized || !EMAIL_REGEX.test(normalized)) {
    throw new AppError(422, 'validation_failed', 'A valid email address is required.');
  }
  return normalized;
}

function validatePassword(password) {
  if (typeof password !== 'string' || password.length < MIN_PASSWORD_LENGTH) {
    throw new AppError(
      422,
      'validation_failed',
      `Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`
    );
  }
  return password;
}

function validateSignup(body) {
  if (!body || typeof body !== 'object') {
    throw new AppError(400, 'bad_request', 'Request body must be a JSON object.');
  }
  return {
    email: validateEmail(body.email),
    password: validatePassword(body.password),
  };
}

function validateLogin(body) {
  if (!body || typeof body !== 'object') {
    throw new AppError(400, 'bad_request', 'Request body must be a JSON object.');
  }
  const email = validateEmail(body.email);
  if (typeof body.password !== 'string' || body.password.length === 0) {
    throw new AppError(422, 'validation_failed', 'Password is required.');
  }
  return {
    email,
    password: body.password,
  };
}

function validateForgotPassword(body, allowedRedirectUrls = []) {
  if (!body || typeof body !== 'object') {
    throw new AppError(400, 'bad_request', 'Request body must be a JSON object.');
  }
  const email = validateEmail(body.email);
  let redirectTo;

  if (body.redirectTo !== undefined) {
    if (typeof body.redirectTo !== 'string' || body.redirectTo.trim() === '') {
      throw new AppError(422, 'validation_failed', 'redirectTo must be a non-empty string.');
    }
    const candidate = body.redirectTo.trim();
    if (!allowedRedirectUrls.includes(candidate)) {
      throw new AppError(400, 'invalid_redirect_url', 'The provided redirectTo URL is not allowlisted.');
    }
    redirectTo = candidate;
  } else if (allowedRedirectUrls.length > 0) {
    redirectTo = allowedRedirectUrls[0];
  }

  return { email, redirectTo };
}

function validateResetPassword(body) {
  if (!body || typeof body !== 'object') {
    throw new AppError(400, 'bad_request', 'Request body must be a JSON object.');
  }
  return {
    password: validatePassword(body.password),
  };
}

module.exports = {
  validateSignup,
  validateLogin,
  validateForgotPassword,
  validateResetPassword,
};

