const express = require('express');
const { asyncHandler } = require('../utils/asyncHandler');
const { createRateLimiter } = require('../middleware/rateLimiter');

function createAuthRouter({ authController, authenticate, authRateLimiter }) {
  const router = express.Router();
  const limiter =
    authRateLimiter || createRateLimiter({ windowMs: 15 * 60 * 1000, max: 20 });

  router.post('/signup', limiter, asyncHandler(authController.signup));
  router.post('/login', limiter, asyncHandler(authController.login));
  router.post('/refresh', limiter, asyncHandler(authController.refresh));
  router.post('/forgot-password', limiter, asyncHandler(authController.forgotPassword));

  router.post('/logout', authenticate, asyncHandler(authController.logout));
  router.get('/me', authenticate, asyncHandler(authController.me));
  router.post('/reset-password', authenticate, asyncHandler(authController.resetPassword));

  return router;
}

module.exports = { createAuthRouter };

