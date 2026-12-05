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
const NOTE_ID = '33333333-3333-3333-3333-333333333333';
const ITEM_ID = '44444444-4444-4444-4444-444444444444';
const TASK_ID = '55555555-5555-5555-5555-555555555555';
const APPROVAL_ID = '66666666-6666-6666-6666-666666666666';
const SESSION_ID = '77777777-7777-7777-7777-777777777777';
const USER_ID = '11111111-1111-1111-1111-111111111111';
const OTHER_USER_ID = '99999999-9999-9999-9999-999999999999';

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

function createMockContext({ role = 'member', approvalApprover = USER_ID } = {}) {
  const user = { id: USER_ID, email: 'member@example.com' };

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
      const state = { eqs: {}, op: 'select', payload: null };
      const chain = {
        select: () => chain,
        insert: (payload) => {
          state.op = 'insert';
          state.payload = payload;
          return chain;
        },
        update: (payload) => {
          state.op = 'update';
          state.payload = payload;
          return chain;
        },
        eq: (col, val) => {
          state.eqs[col] = val;
          return chain;
        },
        is: () => chain,
        order: () => chain,
        then: (resolve) => {
          if (table === 'note_checklists') {
            return Promise.resolve({
              data: [{ id: ITEM_ID, note_id: NOTE_ID, label: 'Ship it', checked: false }],
              error: null,
            }).then(resolve);
          }
          if (table === 'approvals') {
            return Promise.resolve({
              data: [{ id: APPROVAL_ID, target_type: 'task', target_id: TASK_ID, status: 'pending' }],
              error: null,
            }).then(resolve);
          }
          if (table === 'focus_sessions') {
            return Promise.resolve({
              data: [{ id: SESSION_ID, user_id: USER_ID, planned_minutes: 45, status: 'active' }],
              error: null,
            }).then(resolve);
          }
          return Promise.resolve({ data: [], error: null }).then(resolve);
        },
        single: async () => {
          if (table === 'note_checklists') {
            return { data: { id: ITEM_ID, ...state.payload }, error: null };
          }
          if (table === 'approvals') {
            return { data: { id: APPROVAL_ID, status: 'pending', ...state.payload }, error: null };
          }
          if (table === 'focus_sessions') {
            return { data: { id: SESSION_ID, status: 'active', ...state.payload }, error: null };
          }
          return { data: null, error: { message: 'not_found' } };
        },
        maybeSingle: async () => {
          if (table === 'memberships') {
            return {
              data: { id: 'mem-1', workspace_id: WS_ID, user_id: USER_ID, role, status: 'active' },
              error: null,
            };
          }
          if (table === 'notes') {
            return { data: { id: NOTE_ID, workspace_id: WS_ID }, error: null };
          }
          if (table === 'tasks') {
            return { data: { id: TASK_ID, workspace_id: WS_ID }, error: null };
          }
          if (table === 'note_checklists') {
            return {
              data: { id: ITEM_ID, note_id: NOTE_ID, label: 'Updated', checked: true, ...state.payload },
              error: null,
            };
          }
          if (table === 'approvals') {
            if (state.op === 'update') {
              return {
                data: { id: APPROVAL_ID, status: state.payload.status, decided_by: USER_ID },
                error: null,
              };
            }
            return {
              data: {
                id: APPROVAL_ID,
                workspace_id: WS_ID,
                target_type: 'task',
                target_id: TASK_ID,
                approver_id: approvalApprover,
                status: 'pending',
              },
              error: null,
            };
          }
          if (table === 'focus_sessions') {
            return {
              data: { id: SESSION_ID, user_id: USER_ID, ...state.payload },
              error: null,
            };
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

describe('Phase 2 extras: note_checklists, approvals, focus_sessions', () => {
  it('note checklists: list, create, patch, and soft-delete', async () => {
    const app = createApp(TEST_CONFIG, createMockContext());
    const server = app.listen(0);
    try {
      const list = await request(server, {
        path: `/api/workspaces/${WS_ID}/notes/${NOTE_ID}/checklists`,
        headers: { Authorization: 'Bearer valid-token' },
      });
      assert.equal(list.status, 200);
      assert.equal(list.body.items.length, 1);

      const created = await request(server, {
        method: 'POST',
        path: `/api/workspaces/${WS_ID}/notes/${NOTE_ID}/checklists`,
        headers: { Authorization: 'Bearer valid-token' },
        body: { label: 'Verify migration', position: 0 },
      });
      assert.equal(created.status, 201);
      assert.equal(created.body.item.label, 'Verify migration');

      const patched = await request(server, {
        method: 'PATCH',
        path: `/api/workspaces/${WS_ID}/notes/${NOTE_ID}/checklists/${ITEM_ID}`,
        headers: { Authorization: 'Bearer valid-token' },
        body: { checked: true },
      });
      assert.equal(patched.status, 200);
      assert.equal(patched.body.item.checked, true);

      const deleted = await request(server, {
        method: 'DELETE',
        path: `/api/workspaces/${WS_ID}/notes/${NOTE_ID}/checklists/${ITEM_ID}`,
        headers: { Authorization: 'Bearer valid-token' },
      });
      assert.equal(deleted.status, 200);
      assert.equal(deleted.body.deleted, true);
    } finally {
      server.close();
    }
  });

  it('approvals: list, create, decide, and enforce designated approver', async () => {
    const app = createApp(TEST_CONFIG, createMockContext({ role: 'member', approvalApprover: USER_ID }));
    const server = app.listen(0);
    try {
      const created = await request(server, {
        method: 'POST',
        path: `/api/workspaces/${WS_ID}/approvals`,
        headers: { Authorization: 'Bearer valid-token' },
        body: { target_type: 'task', target_id: TASK_ID },
      });
      assert.equal(created.status, 201);

      const decided = await request(server, {
        method: 'POST',
        path: `/api/workspaces/${WS_ID}/approvals/${APPROVAL_ID}/decide`,
        headers: { Authorization: 'Bearer valid-token' },
        body: { status: 'approved', note: 'Looks good' },
      });
      assert.equal(decided.status, 200);
      assert.equal(decided.body.approval.status, 'approved');
    } finally {
      server.close();
    }

    const restrictedApp = createApp(TEST_CONFIG, createMockContext({ role: 'member', approvalApprover: OTHER_USER_ID }));
    const restrictedServer = restrictedApp.listen(0);
    try {
      const forbidden = await request(restrictedServer, {
        method: 'POST',
        path: `/api/workspaces/${WS_ID}/approvals/${APPROVAL_ID}/decide`,
        headers: { Authorization: 'Bearer valid-token' },
        body: { status: 'approved' },
      });
      assert.equal(forbidden.status, 403);
    } finally {
      restrictedServer.close();
    }
  });

  it('focus_sessions: list, start, and complete with validation', async () => {
    const app = createApp(TEST_CONFIG, createMockContext());
    const server = app.listen(0);
    try {
      const invalid = await request(server, {
        method: 'POST',
        path: `/api/workspaces/${WS_ID}/focus-sessions`,
        headers: { Authorization: 'Bearer valid-token' },
        body: { planned_minutes: 999 },
      });
      assert.equal(invalid.status, 422);

      const started = await request(server, {
        method: 'POST',
        path: `/api/workspaces/${WS_ID}/focus-sessions`,
        headers: { Authorization: 'Bearer valid-token' },
        body: { task_id: TASK_ID, planned_minutes: 45 },
      });
      assert.equal(started.status, 201);
      assert.equal(started.body.session.planned_minutes, 45);

      const completed = await request(server, {
        method: 'PATCH',
        path: `/api/workspaces/${WS_ID}/focus-sessions/${SESSION_ID}`,
        headers: { Authorization: 'Bearer valid-token' },
        body: { status: 'completed', actual_seconds: 2700 },
      });
      assert.equal(completed.status, 200);
      assert.equal(completed.body.session.status, 'completed');
      assert.ok(completed.body.session.ended_at);
    } finally {
      server.close();
    }
  });
});
