const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');

const { loadConfig } = require('../src/config/env');
const { createApp } = require('../src/app');

const TEST_CONFIG = loadConfig({
  NODE_ENV: 'test',
  PORT: '4000',
  ALLOWED_ORIGINS: 'http://localhost:8081',
  SUPABASE_URL: 'https://example.supabase.co',
  SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test_key',
});

function request(server, { method = 'GET', path = '/', headers = {}, body = null }) {
  return new Promise((resolve, reject) => {
    const address = server.address();
    const payload = body ? JSON.stringify(body) : null;
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port: address.port,
        path,
        method,
        headers: {
          ...(payload ? { 'Content-Type': 'application/json' } : {}),
          ...headers,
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
            body: data ? JSON.parse(data) : null,
          });
        });
      }
    );
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

function createMockContext() {
  const user = { id: '11111111-1111-1111-1111-111111111111', email: 'u@example.com' };
  const profileRow = {
    id: user.id,
    name: 'Ujjwal',
    job_title: null,
    email: 'u@example.com',
    avatar_url: null,
    time_zone: 'Asia/Kolkata',
    locale: 'en',
  };
  const prefsRow = {
    user_id: user.id,
    theme: 'light',
    push_enabled: true,
    quiet_hours: null,
    analytics_consent: false,
    offline_sync_enabled: true,
    focus_cadence_minutes: 50,
  };

  const anonClient = {
    auth: {
      getUser: async (token) =>
        token === 'valid-token'
          ? { data: { user }, error: null }
          : { data: { user: null }, error: { message: 'Invalid' } },
    },
  };

  const userClient = {
    from: (table) => {
      const chain = {
        _updates: null,
        select: () => chain,
        update: (vals) => {
          chain._updates = vals;
          return chain;
        },
        eq: () => chain,
        is: () => chain,
        maybeSingle: async () => {
          if (table === 'profiles') {
            return { data: chain._updates ? { ...profileRow, ...chain._updates } : profileRow, error: null };
          }
          if (table === 'user_preferences') {
            return { data: chain._updates ? { ...prefsRow, ...chain._updates } : prefsRow, error: null };
          }
          return { data: null, error: null };
        },
      };
      return chain;
    },
  };

  return { anonClient, createUserClient: () => userClient };
}

describe('/api/me endpoints (mocked Supabase)', () => {
  it('rejects unauthenticated requests with 401', async () => {
    const app = createApp(TEST_CONFIG, createMockContext());
    const server = app.listen(0);
    try {
      const res = await request(server, { path: '/api/me/profile' });
      assert.equal(res.status, 401);
    } finally {
      server.close();
    }
  });

  it('GET and PATCH /api/me/profile work and reject protected fields', async () => {
    const app = createApp(TEST_CONFIG, createMockContext());
    const server = app.listen(0);
    try {
      const getRes = await request(server, {
        path: '/api/me/profile',
        headers: { Authorization: 'Bearer valid-token' },
      });
      assert.equal(getRes.status, 200);
      assert.equal(getRes.body.profile.name, 'Ujjwal');

      const patchRes = await request(server, {
        method: 'PATCH',
        path: '/api/me/profile',
        headers: { Authorization: 'Bearer valid-token' },
        body: { name: 'Ujjwal K' },
      });
      assert.equal(patchRes.status, 200);
      assert.equal(patchRes.body.profile.name, 'Ujjwal K');

      const titlePatch = await request(server, {
        method: 'PATCH',
        path: '/api/me/profile',
        headers: { Authorization: 'Bearer valid-token' },
        body: { job_title: 'Product designer' },
      });
      assert.equal(titlePatch.status, 200);
      assert.equal(titlePatch.body.profile.job_title, 'Product designer');

      const badPatch = await request(server, {
        method: 'PATCH',
        path: '/api/me/profile',
        headers: { Authorization: 'Bearer valid-token' },
        body: { id: 'another-user-id', email: 'hacked@example.com' },
      });
      assert.equal(badPatch.status, 422);
      assert.equal(badPatch.body.error.code, 'validation_failed');
    } finally {
      server.close();
    }
  });

  it('GET and PATCH /api/me/preferences work and validate enums', async () => {
    const app = createApp(TEST_CONFIG, createMockContext());
    const server = app.listen(0);
    try {
      const getRes = await request(server, {
        path: '/api/me/preferences',
        headers: { Authorization: 'Bearer valid-token' },
      });
      assert.equal(getRes.status, 200);
      assert.equal(getRes.body.preferences.focus_cadence_minutes, 50);

      const patchRes = await request(server, {
        method: 'PATCH',
        path: '/api/me/preferences',
        headers: { Authorization: 'Bearer valid-token' },
        body: { theme: 'dark', focus_cadence_minutes: 25 },
      });
      assert.equal(patchRes.status, 200);
      assert.equal(patchRes.body.preferences.theme, 'dark');
      assert.equal(patchRes.body.preferences.focus_cadence_minutes, 25);

      const badCadence = await request(server, {
        method: 'PATCH',
        path: '/api/me/preferences',
        headers: { Authorization: 'Bearer valid-token' },
        body: { focus_cadence_minutes: 99 },
      });
      assert.equal(badCadence.status, 422);
    } finally {
      server.close();
    }
  });
});

