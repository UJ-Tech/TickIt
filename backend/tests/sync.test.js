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
const TASK_ID = '55555555-5555-5555-5555-555555555555';
const CONFLICT_ID = '66666666-6666-6666-6666-666666666666';
const APPROVAL_ID = '77777777-7777-7777-7777-777777777777';
const USER_ID = '11111111-1111-1111-1111-111111111111';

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

function createMockContext({
  existingOp = null,
  serverTaskVersion = 1,
  approvalStatus = 'pending',
} = {}) {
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
        gt: () => chain,
        is: () => chain,
        order: () => chain,
        limit: () => chain,
        then: (resolve) => {
          if (table === 'sync_operations' && state.op === 'insert') {
            return Promise.resolve({ error: null }).then(resolve);
          }
          if (table === 'audit_logs' && state.op === 'insert') {
            return Promise.resolve({ error: null }).then(resolve);
          }
          if (table === 'sync_changes') {
            return Promise.resolve({
              data: [{ seq: 11, entity_type: 'task', entity_id: TASK_ID, operation: 'upsert', version: 2 }],
              error: null,
            }).then(resolve);
          }
          if (table === 'conflicts') {
            return Promise.resolve({
              data: [{ id: CONFLICT_ID, entity_type: 'task', entity_id: TASK_ID, status: 'open' }],
              error: null,
            }).then(resolve);
          }
          if (table === 'audit_logs') {
            return Promise.resolve({
              data: [{ id: 'aud-1', action: 'task.updated', entity_type: 'task', entity_id: TASK_ID }],
              error: null,
            }).then(resolve);
          }
          return Promise.resolve({ data: [], error: null }).then(resolve);
        },
        single: async () => {
          if (table === 'sync_changes') {
            return { data: { seq: 12 }, error: null };
          }
          if (table === 'conflicts') {
            if (state.op === 'update') {
              return { data: { id: CONFLICT_ID, status: 'resolved', resolution: state.payload.resolution }, error: null };
            }
            return { data: { id: CONFLICT_ID, status: 'open', ...state.payload }, error: null };
          }
          if (table === 'tasks') {
            return {
              data: { id: TASK_ID, title: state.payload.title || 'Synced Task', version: serverTaskVersion + 1 },
              error: null,
            };
          }
          if (table === 'approvals') {
            return {
              data: {
                id: APPROVAL_ID,
                workspace_id: WS_ID,
                status: state.payload?.status || approvalStatus,
                version: 2,
              },
              error: null,
            };
          }
          return { data: null, error: { message: 'not_found' } };
        },
        maybeSingle: async () => {
          if (table === 'memberships') {
            return {
              data: { id: 'mem-1', workspace_id: WS_ID, user_id: USER_ID, role: 'member', status: 'active' },
              error: null,
            };
          }
          if (table === 'sync_operations') {
            return { data: existingOp, error: null };
          }
          if (table === 'tasks') {
            return { data: { id: TASK_ID, title: 'Server Title', version: serverTaskVersion }, error: null };
          }
          if (table === 'approvals') {
            return {
              data: {
                id: APPROVAL_ID,
                workspace_id: WS_ID,
                status: approvalStatus,
                approver_id: null,
                version: 1,
              },
              error: null,
            };
          }
          if (table === 'conflicts') {
            return {
              data: {
                id: CONFLICT_ID,
                workspace_id: WS_ID,
                entity_type: 'task',
                entity_id: TASK_ID,
                client_payload: { title: 'Client Title' },
                server_payload: { title: 'Server Title' },
                status: 'open',
              },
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

describe('Phase 3: sync push/pull, conflicts, and audit logs', () => {
  it('POST /sync/push deduplicates by idempotency_key and records conflicts on version mismatch', async () => {
    const dedupApp = createApp(
      TEST_CONFIG,
      createMockContext({ existingOp: { id: 'op-1', status: 'applied', result_payload: { status: 'applied', seq: 9 } } })
    );
    const dedupServer = dedupApp.listen(0);
    try {
      const res = await request(dedupServer, {
        method: 'POST',
        path: `/api/workspaces/${WS_ID}/sync/push`,
        headers: { Authorization: 'Bearer valid-token' },
        body: {
          operations: [
            {
              idempotency_key: 'idem-key-12345678',
              entity_type: 'task',
              entity_id: TASK_ID,
              operation: 'upsert',
              payload: { title: 'Retry' },
            },
          ],
        },
      });
      assert.equal(res.status, 200);
      assert.equal(res.body.results[0].deduplicated, true);
      assert.equal(res.body.results[0].seq, 9);
    } finally {
      dedupServer.close();
    }

    const conflictApp = createApp(TEST_CONFIG, createMockContext({ existingOp: null, serverTaskVersion: 3 }));
    const conflictServer = conflictApp.listen(0);
    try {
      const res = await request(conflictServer, {
        method: 'POST',
        path: `/api/workspaces/${WS_ID}/sync/push`,
        headers: { Authorization: 'Bearer valid-token' },
        body: {
          operations: [
            {
              idempotency_key: 'idem-key-conflict-1',
              entity_type: 'task',
              entity_id: TASK_ID,
              operation: 'upsert',
              base_version: 1,
              payload: { title: 'Stale client edit' },
            },
          ],
        },
      });
      assert.equal(res.status, 200);
      assert.equal(res.body.results[0].status, 'conflict');
      assert.equal(res.body.results[0].conflict.id, CONFLICT_ID);
    } finally {
      conflictServer.close();
    }
  });

  it('refuses to decide an approval that is already settled', async () => {
    const decide = (approvalStatus) =>
      createApp(TEST_CONFIG, createMockContext({ approvalStatus })).listen(0);

    const pendingServer = decide('pending');
    try {
      const res = await request(pendingServer, {
        method: 'POST',
        path: `/api/workspaces/${WS_ID}/sync/push`,
        headers: { Authorization: 'Bearer valid-token' },
        body: {
          operations: [
            {
              idempotency_key: 'idem-approval-decide-1',
              entity_type: 'approval',
              entity_id: APPROVAL_ID,
              operation: 'upsert',
              payload: { status: 'approved' },
            },
          ],
        },
      });
      assert.equal(res.status, 200);
      assert.equal(res.body.results[0].status, 'applied');
      assert.equal(res.body.results[0].entity.status, 'approved');
    } finally {
      pendingServer.close();
    }

    const settledServer = decide('approved');
    try {
      const res = await request(settledServer, {
        method: 'POST',
        path: `/api/workspaces/${WS_ID}/sync/push`,
        headers: { Authorization: 'Bearer valid-token' },
        body: {
          operations: [
            {
              idempotency_key: 'idem-approval-decide-2',
              entity_type: 'approval',
              entity_id: APPROVAL_ID,
              operation: 'upsert',
              payload: { status: 'rejected' },
            },
          ],
        },
      });
      assert.equal(res.status, 409);
      assert.equal(res.body.error.code, 'approval_already_decided');
    } finally {
      settledServer.close();
    }
  });

  it('GET /sync/pull, GET /sync/conflicts, POST /sync/conflicts/:id/resolve, GET /sync/audit', async () => {
    const app = createApp(TEST_CONFIG, createMockContext());
    const server = app.listen(0);
    try {
      const pull = await request(server, {
        path: `/api/workspaces/${WS_ID}/sync/pull?cursor=10&limit=50`,
        headers: { Authorization: 'Bearer valid-token' },
      });
      assert.equal(pull.status, 200);
      assert.equal(pull.body.changes.length, 1);
      assert.equal(pull.body.nextCursor, 11);

      const conflicts = await request(server, {
        path: `/api/workspaces/${WS_ID}/sync/conflicts`,
        headers: { Authorization: 'Bearer valid-token' },
      });
      assert.equal(conflicts.status, 200);
      assert.equal(conflicts.body.conflicts.length, 1);

      const resolved = await request(server, {
        method: 'POST',
        path: `/api/workspaces/${WS_ID}/sync/conflicts/${CONFLICT_ID}/resolve`,
        headers: { Authorization: 'Bearer valid-token' },
        body: { resolution: 'keep_mine' },
      });
      assert.equal(resolved.status, 200);
      assert.equal(resolved.body.conflict.status, 'resolved');
      assert.equal(resolved.body.conflict.resolution, 'keep_mine');

      const audit = await request(server, {
        path: `/api/workspaces/${WS_ID}/sync/audit`,
        headers: { Authorization: 'Bearer valid-token' },
      });
      assert.equal(audit.status, 200);
      assert.equal(audit.body.logs.length, 1);
    } finally {
      server.close();
    }
  });
});
