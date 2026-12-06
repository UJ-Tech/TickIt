const rateLimit = require('express-rate-limit');

/**
 * Request limiting.
 *
 * Keyed by the authenticated user when there is one, so colleagues sharing an
 * office or carrier NAT address each get their own budget. Without this a sync
 * burst from one account could 429 everybody behind the same IP for a quarter
 * of an hour.
 */
const keyFor = (req) => (req.user?.id ? `user:${req.user.id}` : `ip:${req.ip}`);

function createRateLimiter({
  windowMs = 15 * 60 * 1000,
  max = 300,
  keyGenerator = keyFor,
} = {}) {
  const retryAfterSeconds = Math.max(1, Math.ceil(windowMs / 1000));

  return rateLimit({
    windowMs,
    max,
    keyGenerator,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res) => {
      res.setHeader('Retry-After', String(retryAfterSeconds));
      res.status(429).json({
        error: {
          code: 'rate_limited',
          message: 'Too many requests. Please try again later.',
        },
      });
    },
  });
}

module.exports = { createRateLimiter, keyFor };
