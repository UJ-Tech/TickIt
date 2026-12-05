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

const WORKSPACE_TEAM_ID = '22222222-2222-2222-2222-222222222222';
const WORKSPACE_PERSONAL_ID = '33333333-3333-3333-3333-333333333333';
const INVITE_ID = '44444444-4444-4444-4444-444444444444';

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

function createMockContext({ role = 'owner' } = {}) {
  const user = { id: '11111111-1111-1111-1111-111111111111', email: 'owner@example.com' };
  const sampleInvite = {
    id: INVITE_ID,
    workspace_id: WORKSPACE_TEAM_ID,
    email: 'teammate@example.com',
    role: 'member',
    expires_at: '2026-12-12T00:00:00Z',
    accepted_at: null,
    accepted_by: null,
    created_by: user.id,
    created_at: '2026-12-05T00:00:00Z',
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
    rpc: async (fn, params) => {
      if (fn === 'accept_invite') {
        if (params.p_token === 'valid-invite-token-123456') {
          return { data: WORKSPACE_TEAM_ID, error: null };
        }
        if (params.p_token === 'wrong-email-token-123456') {
          return { data: null, error: { message: 'invite_email_mismatch', code: 'P0001' } };
        }
        return { data: null, error: { message: 'invite_invalid_or_expired', code: 'P0001' } };
      }
      if (fn === 'leave_workspace') {
        if (role === 'owner') {
          return { data: null, error: { message: 'owner_must_transfer_or_delete_workspace', code: 'P0001' } };
        }
        return { data: null, error: null };
      }
      return { data: null, error: { message: 'unknown_rpc' } };
    },
    from: (table) => {
      const state = { eqs: {}, op: 'select', insertPayload: null };
      const chain = {
        select: () => chain,
        insert: (payload) => {
          state.op = 'insert';
          state.insertPayload = payload;
          return chain;
        },
        delete: () => {
          state.op = 'delete';
          return chain;
        },
        eq: (col, val) => {
          state.eqs[col] = val;
          return chain;
        },
        is: () => chain,
        order: async () => ({ data: [sampleInvite], error: null }),
        single: async () => {
          if (table === 'invites' && state.op === 'insert') {
            return {
              data: {
                ...sampleInvite,
                email: state.insertPayload.email,
                role: state.insertPayload.role,
              },
              error: null,
            };
          }
          return { data: null, error: { message: 'not_found' } };
        },
        maybeSingle: async () => {
          if (table === 'memberships') {
            return {
              data: {
                id: 'mem-1',
                workspace_id: state.eqs.workspace_id,
                user_id: user.id,
                role,
                status: 'active',
              },
              error: null,
            };
          }
          if (table === 'workspaces') {
            if (state.eqs.id === WORKSPACE_TEAM_ID) {
              return { data: { id: WORKSPACE_TEAM_ID, kind: 'team' }, error: null };
            }
            if (state.eqs.id === WORKSPACE_PERSONAL_ID) {
              return { data: { id: WORKSPACE_PERSONAL_ID, kind: 'personal' }, error: null };
            }
            return { data: null, error: null };
          }
          if (table === 'invites' && state.op === 'delete') {
            if (state.eqs.id === INVITE_ID) {
              return { data: { id: INVITE_ID }, error: null };
            }
            return { data: null, error: null };
          }
          return { data: null, error: null };
        },
      };
      return chain;
    },
  };

  return {
    anonClient,
    createUserClient: () => userClient,
  };
}

describe('Workspace invites and leave endpoints (mocked Supabase)', () => {
  it('GET/POST/DELETE /api/workspaces/:workspaceId/invites manage team invites', async () => {
    const app = createApp(TEST_CONFIG, createMockContext({ role: 'owner' }));
    const server = app.listen(0);
    try {
      const list = await request(server, {
        path: `/api/workspaces/${WORKSPACE_TEAM_ID}/invites`,
        headers: { Authorization: 'Bearer valid-token' },
      });
      assert.equal(list.status, 200);
      assert.equal(list.body.invites.length, 1);

      const personalReject = await request(server, {
        method: 'POST',
        path: `/api/workspaces/${WORKSPACE_PERSONAL_ID}/invites`,
        headers: { Authorization: 'Bearer valid-token' },
        body: { email: 'teammate@example.com', role: 'member' },
      });
      assert.equal(personalReject.status, 400);
      assert.equal(personalReject.body.error.code, 'personal_workspace_no_invites');

      const created = await request(server, {
        method: 'POST',
        path: `/api/workspaces/${WORKSPACE_TEAM_ID}/invites`,
        headers: { Authorization: 'Bearer valid-token' },
        body: { email: 'NewMember@Example.com', role: 'member' },
      });
      assert.equal(created.status, 201);
      assert.equal(created.body.invite.email, 'newmember@example.com');
      assert.ok(typeof created.body.inviteToken === 'string' && created.body.inviteToken.length === 64);

      const revoked = await request(server, {
        method: 'DELETE',
        path: `/api/workspaces/${WORKSPACE_TEAM_ID}/invites/${INVITE_ID}`,
        headers: { Authorization: 'Bearer valid-token' },
      });
      assert.equal(revoked.status, 200);
      assert.equal(revoked.body.deleted, true);
    } finally {
      server.close();
    }
  });

  it('POST /api/invites/accept handles valid, expired, and mismatched-email tokens', async () => {
    const app = createApp(TEST_CONFIG, createMockContext());
    const server = app.listen(0);
    try {
      const expired = await request(server, {
        method: 'POST',
        path: '/api/invites/accept',
        headers: { Authorization: 'Bearer valid-token' },
        body: { token: 'expired-invite-token-123456' },
      });
      assert.equal(expired.status, 400);
      assert.equal(expired.body.error.code, 'invite_invalid_or_expired');

      const mismatch = await request(server, {
        method: 'POST',
        path: '/api/invites/accept',
        headers: { Authorization: 'Bearer valid-token' },
        body: { token: 'wrong-email-token-123456' },
      });
      assert.equal(mismatch.status, 403);
      assert.equal(mismatch.body.error.code, 'invite_email_mismatch');

      const ok = await request(server, {
        method: 'POST',
        path: '/api/invites/accept',
        headers: { Authorization: 'Bearer valid-token' },
        body: { token: 'valid-invite-token-123456' },
      });
      assert.equal(ok.status, 200);
      assert.equal(ok.body.workspaceId, WORKSPACE_TEAM_ID);
    } finally {
      server.close();
    }
  });

  it('POST /api/workspaces/:workspaceId/leave blocks owner and allows member', async () => {
    const ownerApp = createApp(TEST_CONFIG, createMockContext({ role: 'owner' }));
    const ownerServer = ownerApp.listen(0);
    try {
      const res = await request(ownerServer, {
        method: 'POST',
        path: `/api/workspaces/${WORKSPACE_TEAM_ID}/leave`,
        headers: { Authorization: 'Bearer valid-token' },
      });
      assert.equal(res.status, 400);
      assert.equal(res.body.error.code, 'owner_cannot_leave');
    } finally {
      ownerServer.close();
    }

    const memberApp = createApp(TEST_CONFIG, createMockContext({ role: 'member' }));
    const memberServer = memberApp.listen(0);
    try {
      const res = await request(memberServer, {
        method: 'POST',
        path: `/api/workspaces/${WORKSPACE_TEAM_ID}/leave`,
        headers: { Authorization: 'Bearer valid-token' },
      });
      assert.equal(res.status, 200);
      assert.equal(res.body.left, true);
    } finally {
      memberServer.close();
    }
  });
});
