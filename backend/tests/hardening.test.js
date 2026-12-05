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

const WS_ID = '22222222-2222-2222-2222-222222222222';
const USER_ID = '11111111-1111-1111-1111-111111111111';

function request(server, { method = 'GET', path = '/', headers = {}, rawBody = null }) {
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
          resolve({
            status: res.statusCode,
            body: data ? JSON.parse(data) : null,
          });
        });
      }
    );
    req.on('error', reject);
    if (rawBody !== null) req.write(rawBody);
    req.end();
  });
}

function createMockContext({ role = 'guest', isMember = true } = {}) {
  const user = { id: USER_ID, email: 'user@example.com' };

  const anonClient = {
    auth: {
      getUser: async (token) =>
        token === 'valid-token'
          ? { data: { user }, error: null }
          : { data: { user: null }, error: { message: 'Invalid' } },
    },
  };

  const userClient = {
    from: () => {
      const chain = {
        select: () => chain,
        eq: () => chain,
        is: () => chain,
        order: () => chain,
        limit: () => chain,
        then: (resolve) => Promise.resolve({ data: [], error: null }).then(resolve),
        maybeSingle: async () => ({
          data: isMember
            ? { id: 'mem-1', workspace_id: WS_ID, user_id: USER_ID, role, status: 'active' }
            : null,
          error: null,
        }),
      };
      return chain;
    },
  };

  return {
    anonClient,
    createUserClient: () => userClient,
  };
}

describe('Phase 6: Security, RBAC, and Hardening checks', () => {
  it('blocks unauthenticated requests across all protected routes', async () => {
    const app = createApp(TEST_CONFIG, createMockContext());
    const server = app.listen(0);
    try {
      const endpoints = [
        ['GET', '/api/me/profile'],
        ['GET', '/api/me/notifications'],
        ['GET', '/api/me/exports'],
        ['GET', '/api/me/deletion'],
        ['GET', '/api/workspaces'],
        ['GET', `/api/workspaces/${WS_ID}/tasks`],
        ['GET', `/api/workspaces/${WS_ID}/sync/pull`],
        ['GET', `/api/workspaces/${WS_ID}/channels`],
        ['GET', `/api/workspaces/${WS_ID}/rules`],
        ['GET', `/api/workspaces/${WS_ID}/search?q=test`],
        ['GET', `/api/workspaces/${WS_ID}/files`],
      ];

      for (const [method, path] of endpoints) {
        const res = await request(server, { method, path });
        assert.equal(res.status, 401, `Expected 401 for ${method} ${path}`);
      }
    } finally {
      server.close();
    }
  });

  it('enforces workspace boundary (403 for non-members) and guest read-only restrictions', async () => {
    const nonMemberApp = createApp(TEST_CONFIG, createMockContext({ isMember: false }));
    const nonMemberServer = nonMemberApp.listen(0);
    try {
      const res = await request(nonMemberServer, {
        path: `/api/workspaces/${WS_ID}/tasks`,
        headers: { Authorization: 'Bearer valid-token' },
      });
      assert.equal(res.status, 403);
      assert.equal(res.body.error.code, 'forbidden');
    } finally {
      nonMemberServer.close();
    }

    const guestApp = createApp(TEST_CONFIG, createMockContext({ role: 'guest', isMember: true }));
    const guestServer = guestApp.listen(0);
    try {
      const readRes = await request(guestServer, {
        path: `/api/workspaces/${WS_ID}/tasks`,
        headers: { Authorization: 'Bearer valid-token' },
      });
      assert.equal(readRes.status, 200);

      const writeEndpoints = [
        ['POST', `/api/workspaces/${WS_ID}/tasks`],
        ['POST', `/api/workspaces/${WS_ID}/sync/push`],
        ['POST', `/api/workspaces/${WS_ID}/channels`],
        ['POST', `/api/workspaces/${WS_ID}/rules`],
        ['POST', `/api/workspaces/${WS_ID}/files`],
        ['POST', `/api/workspaces/${WS_ID}/approvals`],
      ];

      for (const [method, path] of writeEndpoints) {
        const writeRes = await request(guestServer, {
          method,
          path,
          headers: { Authorization: 'Bearer valid-token', 'Content-Type': 'application/json' },
          rawBody: '{}',
        });
        assert.equal(writeRes.status, 403, `Expected 403 for guest ${method} ${path}`);
      }
    } finally {
      guestServer.close();
    }
  });

  it('rejects disallowed CORS origins and malformed JSON cleanly', async () => {
    const app = createApp(TEST_CONFIG, createMockContext());
    const server = app.listen(0);
    try {
      const corsRes = await request(server, {
        path: '/api/health',
        headers: { Origin: 'https://evil.example.com' },
      });
      assert.equal(corsRes.status, 403);
      assert.equal(corsRes.body.error.code, 'forbidden');

      const jsonRes = await request(server, {
        method: 'POST',
        path: '/api/auth/login',
        headers: { 'Content-Type': 'application/json' },
        rawBody: '{bad-json',
      });
      assert.equal(jsonRes.status, 400);
      assert.equal(jsonRes.body.error.code, 'invalid_json');
    } finally {
      server.close();
    }
  });
});
