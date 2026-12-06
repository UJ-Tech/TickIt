const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');

const express = require('express');

const { createRateLimiter } = require('../src/middleware/rateLimiter');

function buildServer() {
  const app = express();

  // The limiter keys on `req.user`; this stands in for the auth middleware.
  app.use((req, res, next) => {
    const user = req.headers['x-test-user'];
    if (user) req.user = { id: user };
    next();
  });
  app.use(createRateLimiter({ windowMs: 60 * 1000, max: 2 }));
  app.get('/', (req, res) => res.json({ ok: true }));

  return new Promise((resolve) => {
    const server = app.listen(0, '127.0.0.1', () => resolve(server));
  });
}

function call(server, { user, ip } = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port: server.address().port,
        path: '/',
        method: 'GET',
        headers: {
          ...(user ? { 'x-test-user': user } : {}),
          // Each request can pretend to come from its own address.
          ...(ip ? { 'x-forwarded-for': ip } : {}),
        },
      },
      (res) => {
        let data = '';
        res.on('data', (chunk) => {
          data += chunk;
        });
        res.on('end', () => {
          resolve({
            status: res.statusCode,
            headers: res.headers,
            body: data ? JSON.parse(data) : null,
          });
        });
      },
    );
    req.on('error', reject);
    req.end();
  });
}

describe('rate limiter', () => {
  it('returns 429 with Retry-After once the budget is spent', async () => {
    const server = await buildServer();

    try {
      const first = await call(server, { user: 'user-a' });
      const second = await call(server, { user: 'user-a' });
      const third = await call(server, { user: 'user-a' });

      assert.equal(first.status, 200);
      assert.equal(second.status, 200);
      assert.equal(third.status, 429);
      assert.equal(third.body.error.code, 'rate_limited');
      assert.equal(third.headers['retry-after'], '60');
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it('gives each user their own budget behind one address', async () => {
    const server = await buildServer();

    try {
      await call(server, { user: 'user-a', ip: '203.0.113.9' });
      await call(server, { user: 'user-a', ip: '203.0.113.9' });

      const otherUser = await call(server, { user: 'user-b', ip: '203.0.113.9' });
      const anonymous = await call(server, { ip: '198.51.100.4' });

      assert.equal(otherUser.status, 200);
      assert.equal(anonymous.status, 200);
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  });
});
