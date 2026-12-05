const logger = require('../utils/logger');

class AppError extends Error {
  constructor(statusCode, code, message, details = undefined) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.isOperational = true;
  }
}

function notFoundHandler(req, res) {
  res.status(404).json({
    error: {
      code: 'not_found',
      message: 'The requested resource was not found.',
    },
  });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  // Handle CORS rejection cleanly
  if (err && err.message === 'CORS_NOT_ALLOWED') {
    return res.status(403).json({
      error: {
        code: 'forbidden',
        message: 'Origin not allowed by CORS policy.',
      },
    });
  }

  // Handle malformed JSON bodies
  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({
      error: {
        code: 'invalid_json',
        message: 'Malformed JSON request body.',
      },
    });
  }

  const statusCode = err && err.isOperational ? err.statusCode : 500;
  const code = err && err.isOperational ? err.code : 'internal_error';
  const message =
    err && err.isOperational
      ? err.message
      : 'An unexpected error occurred. Please try again later.';

  if (statusCode >= 500) {
    logger.error('Unhandled server error', {
      method: req.method,
      path: req.originalUrl,
      statusCode,
      errorName: err ? err.name : 'Error',
      errorMessage: err ? err.message : 'Unknown error',
    });
  }

  const payload = {
    error: {
      code,
      message,
    },
  };

  if (err && err.isOperational && err.details) {
    payload.error.details = err.details;
  }

  return res.status(statusCode).json(payload);
}

module.exports = {
  AppError,
  notFoundHandler,
  errorHandler,
};

