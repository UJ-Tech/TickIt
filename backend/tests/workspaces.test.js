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

const WORKSPACE_ACTIVE_ID = '22222222-2222-2222-2222-222222222222';
const WORKSPACE_DELETED_ID = '33333333-3333-3333-3333-333333333333';
const WORKSPACE_OTHER_ID = '44444444-4444-4444-4444-444444444444';

function request(server, { method = 'GET', path = '/', headers = {} }) {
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
    req.end();
  });
}

function createMockContext() {
  const user = { id: '11111111-1111-1111-1111-111111111111', email: 'u@example.com' };
  const activeWorkspace = {
    id: WORKSPACE_ACTIVE_ID,
    name: 'Personal',
    kind: 'personal',
    owner_id: user.id,
    icon: null,
    settings: {},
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
      const state = { eqs: {} };
      const chain = {
        select: () => chain,
        eq: (col, val) => {
          state.eqs[col] = val;
          return chain;
        },
        is: () => chain,
        order: async () => ({ data: [activeWorkspace], error: null }),
        maybeSingle: async () => {
          if (table === 'memberships') {
            if (
              state.eqs.workspace_id === WORKSPACE_ACTIVE_ID ||
              state.eqs.workspace_id === WORKSPACE_DELETED_ID
            ) {
              return {
                data: {
                  id: 'mem-1',
                  workspace_id: state.eqs.workspace_id,
                  user_id: user.id,
                  role: 'owner',
                  status: 'active',
                },
                error: null,
              };
            }
            return { data: null, error: null };
          }
          if (table === 'workspaces') {
            if (state.eqs.id === WORKSPACE_ACTIVE_ID) {
              return { data: activeWorkspace, error: null };
            }
            // Soft-deleted workspace excluded by .is('deleted_at', null)
            return { data: null, error: null };
          }
          return { data: null, error: null };
        },
      };
      return chain;
    },
  };

  return { anonClient, createUserClient: () => userClient };
}

describe('/api/workspaces endpoints (mocked Supabase)', () => {
  it('rejects unauthenticated requests with 401', async () => {
    const app = createApp(TEST_CONFIG, createMockContext());
    const server = app.listen(0);
    try {
      const res = await request(server, { path: '/api/workspaces' });
      assert.equal(res.status, 401);
    } finally {
      server.close();
    }
  });

  it('GET /api/workspaces lists active workspaces', async () => {
    const app = createApp(TEST_CONFIG, createMockContext());
    const server = app.listen(0);
    try {
      const res = await request(server, {
        path: '/api/workspaces',
        headers: { Authorization: 'Bearer valid-token' },
      });
      assert.equal(res.status, 200);
      assert.equal(res.body.workspaces.length, 1);
      assert.equal(res.body.workspaces[0].id, WORKSPACE_ACTIVE_ID);
    } finally {
      server.close();
    }
  });

  it('GET /api/workspaces/:workspaceId enforces UUID, membership, and soft-delete', async () => {
    const app = createApp(TEST_CONFIG, createMockContext());
    const server = app.listen(0);
    try {
      const badUuid = await request(server, {
        path: '/api/workspaces/not-a-uuid',
        headers: { Authorization: 'Bearer valid-token' },
      });
      assert.equal(badUuid.status, 400);
      assert.equal(badUuid.body.error.code, 'invalid_workspace_id');

      const nonMember = await request(server, {
        path: `/api/workspaces/${WORKSPACE_OTHER_ID}`,
        headers: { Authorization: 'Bearer valid-token' },
      });
      assert.equal(nonMember.status, 403);
      assert.equal(nonMember.body.error.code, 'forbidden');

      const softDeleted = await request(server, {
        path: `/api/workspaces/${WORKSPACE_DELETED_ID}`,
        headers: { Authorization: 'Bearer valid-token' },
      });
      assert.equal(softDeleted.status, 404);

      const ok = await request(server, {
        path: `/api/workspaces/${WORKSPACE_ACTIVE_ID}`,
        headers: { Authorization: 'Bearer valid-token' },
      });
      assert.equal(ok.status, 200);
      assert.equal(ok.body.workspace.id, WORKSPACE_ACTIVE_ID);
      assert.equal(ok.body.membership.role, 'owner');
    } finally {
      server.close();
    }
  });
});

