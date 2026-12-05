const rateLimit = require('express-rate-limit');

function createRateLimiter({ windowMs = 15 * 60 * 1000, max = 100 } = {}) {
  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res) => {
      res.status(429).json({
        error: {
          code: 'rate_limited',
          message: 'Too many requests. Please try again later.',
        },
      });
    },
  });
}

module.exports = { createRateLimiter };

