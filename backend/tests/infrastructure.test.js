const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');

const { loadConfig } = require('../src/config/env');
const { createAnonClient, createUserClient } = require('../src/config/supabase');
const { createApp } = require('../src/app');
const { createRateLimiter } = require('../src/middleware/rateLimiter');
const { redactValue } = require('../src/utils/logger');

const VALID_ENV = {
  NODE_ENV: 'test',
  PORT: '4000',
  ALLOWED_ORIGINS: 'http://localhost:8081,https://app.tickit.example',
  SUPABASE_URL: 'https://example.supabase.co',
  SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test_key',
  PASSWORD_RESET_REDIRECT_URLS: 'tickit://reset-password',
};

function request(server, { method = 'GET', path = '/', headers = {}, body = null }) {
  return new Promise((resolve, reject) => {
    const address = server.address();
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port: address.port,
        path,
        method,
        headers,
      },
      (res) => {
        let data = '';
        res.on('data', (chunk) => {
          data += chunk;
        });
        res.on('end', () => {
          let parsed = null;
          try {
            parsed = data ? JSON.parse(data) : null;
          } catch {
            parsed = data;
          }
          resolve({ status: res.statusCode, headers: res.headers, body: parsed });
        });
      }
    );
    req.on('error', reject);
    if (body) {
      req.write(body);
    }
    req.end();
  });
}

describe('Environment configuration', () => {
  it('loads valid configuration', () => {
    const config = loadConfig(VALID_ENV);
    assert.equal(config.port, 4000);
    assert.equal(config.supabaseUrl, 'https://example.supabase.co');
    assert.deepEqual(config.allowedOrigins, ['http://localhost:8081', 'https://app.tickit.example']);
  });

  it('throws when required variables are missing', () => {
    assert.throws(() => loadConfig({}), /Missing required environment variables/);
  });

  it('throws on invalid SUPABASE_URL', () => {
    assert.throws(
      () => loadConfig({ ...VALID_ENV, SUPABASE_URL: 'not-a-url' }),
      /Invalid SUPABASE_URL/
    );
  });
});

describe('Supabase client factory', () => {
  it('creates anon and user-scoped clients without throwing', () => {
    const config = loadConfig(VALID_ENV);
    const anon = createAnonClient(config);
    const userClient = createUserClient(config, 'sample-jwt-token');
    assert.ok(anon);
    assert.ok(userClient);
  });

  it('requires an access token for user-scoped client', () => {
    const config = loadConfig(VALID_ENV);
    assert.throws(() => createUserClient(config, ''), /Access token is required/);
  });
});

describe('Logger secret redaction', () => {
  it('redacts sensitive keys recursively', () => {
    const redacted = redactValue({
      email: 'user@example.com',
      password: 'super-secret-password',
      nested: {
        access_token: 'jwt-token',
        authorization: 'Bearer abc',
      },
    });
    assert.equal(redacted.email, 'user@example.com');
    assert.equal(redacted.password, '[REDACTED]');
    assert.equal(redacted.nested.access_token, '[REDACTED]');
    assert.equal(redacted.nested.authorization, '[REDACTED]');
  });
});

describe('Express app infrastructure', () => {
  it('returns 200 { status: "ok" } on GET /api/health with security headers', async () => {
    const config = loadConfig(VALID_ENV);
    const app = createApp(config);
    const server = app.listen(0);
    try {
      const res = await request(server, { path: '/api/health' });
      assert.equal(res.status, 200);
      assert.deepEqual(res.body, { status: 'ok' });
      assert.equal(res.headers['x-powered-by'], undefined);
      assert.ok(res.headers['x-content-type-options']);
    } finally {
      server.close();
    }
  });

  it('reports the database as reachable when the probe succeeds', async () => {
    const config = loadConfig(VALID_ENV);
    const builder = {
      select: () => builder,
      limit: () => builder,
      abortSignal: async () => ({ error: null }),
    };
    const app = createApp(config, { supabase: { from: () => builder } });
    const server = app.listen(0);
    try {
      const res = await request(server, { path: '/api/health/db' });
      assert.equal(res.status, 200);
      assert.deepEqual(res.body, { status: 'ok', database: 'reachable' });
    } finally {
      server.close();
    }
  });

  it('reports 503 when the database probe fails', async () => {
    const config = loadConfig(VALID_ENV);
    const builder = {
      select: () => builder,
      limit: () => builder,
      abortSignal: async () => ({ error: { message: 'database unavailable' } }),
    };
    const app = createApp(config, { supabase: { from: () => builder } });
    const server = app.listen(0);
    try {
      const res = await request(server, { path: '/api/health/db' });
      assert.equal(res.status, 503);
      assert.deepEqual(res.body, {
        status: 'degraded',
        database: 'unreachable',
      });
    } finally {
      server.close();
    }
  });

  it('rejects disallowed CORS origins with 403', async () => {
    const config = loadConfig(VALID_ENV);
    const app = createApp(config);
    const server = app.listen(0);
    try {
      const res = await request(server, {
        path: '/api/health',
        headers: { Origin: 'https://evil.example.com' },
      });
      assert.equal(res.status, 403);
      assert.equal(res.body.error.code, 'forbidden');
    } finally {
      server.close();
    }
  });

  it('returns 404 for unknown routes without leaking stack traces', async () => {
    const config = loadConfig(VALID_ENV);
    const app = createApp(config);
    const server = app.listen(0);
    try {
      const res = await request(server, { path: '/api/does-not-exist' });
      assert.equal(res.status, 404);
      assert.equal(res.body.error.code, 'not_found');
    } finally {
      server.close();
    }
  });

  it('enforces rate limiting with 429', async () => {
    const config = loadConfig(VALID_ENV);
    const strictLimiter = createRateLimiter({ windowMs: 60_000, max: 2 });
    const app = createApp(config, { rateLimiter: strictLimiter });
    const server = app.listen(0);
    try {
      // Health checks are deliberately exempt so uptime probes cannot spend a
      // client's budget; a normal API request is what the limiter counts.
      const r1 = await request(server, { path: '/api/does-not-exist' });
      const r2 = await request(server, { path: '/api/does-not-exist' });
      const r3 = await request(server, { path: '/api/does-not-exist' });
      const health = await request(server, { path: '/api/health' });
      assert.equal(r1.status, 404);
      assert.equal(r2.status, 404);
      assert.equal(r3.status, 429);
      assert.equal(r3.body.error.code, 'rate_limited');
      assert.equal(health.status, 200);
    } finally {
      server.close();
    }
  });
});

