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
const CHANNEL_ID = '33333333-3333-3333-3333-333333333333';
const RULE_ID = '44444444-4444-4444-4444-444444444444';
const NOTIF_ID = '55555555-5555-5555-5555-555555555555';
const DEVICE_ID = '66666666-6666-6666-6666-666666666666';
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

function createMockContext({ role = 'owner', ruleStatus = 'active' } = {}) {
  const user = { id: USER_ID, email: 'owner@example.com' };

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
        upsert: (payload) => {
          state.op = 'upsert';
          state.payload = payload;
          return chain;
        },
        update: (payload) => {
          state.op = 'update';
          state.payload = payload;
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
        order: () => chain,
        limit: () => chain,
        then: (resolve) => {
          if (table === 'notifications' && state.op === 'update') {
            return Promise.resolve({ error: null }).then(resolve);
          }
          if (table === 'notifications') {
            return Promise.resolve({
              data: [{ id: NOTIF_ID, kind: 'approval', title: 'Review needed', read_at: null }],
              error: null,
            }).then(resolve);
          }
          if (table === 'channels') {
            return Promise.resolve({
              data: [{ id: CHANNEL_ID, name: 'general', kind: 'topic' }],
              error: null,
            }).then(resolve);
          }
          if (table === 'messages') {
            return Promise.resolve({
              data: [{ id: 'msg-1', channel_id: CHANNEL_ID, body: 'Hello team' }],
              error: null,
            }).then(resolve);
          }
          if (table === 'rules') {
            return Promise.resolve({
              data: [{ id: RULE_ID, name: 'Auto follow-up', status: ruleStatus }],
              error: null,
            }).then(resolve);
          }
          if (table === 'rule_runs') {
            return Promise.resolve({
              data: [{ id: 'run-1', rule_id: RULE_ID, status: 'succeeded' }],
              error: null,
            }).then(resolve);
          }
          return Promise.resolve({ data: [], error: null }).then(resolve);
        },
        single: async () => {
          if (table === 'devices') {
            return { data: { id: DEVICE_ID, ...state.payload }, error: null };
          }
          if (table === 'channels') {
            return { data: { id: CHANNEL_ID, ...state.payload }, error: null };
          }
          if (table === 'messages') {
            return { data: { id: 'msg-2', ...state.payload }, error: null };
          }
          if (table === 'rules') {
            return { data: { id: RULE_ID, status: 'active', ...state.payload }, error: null };
          }
          if (table === 'tasks') {
            return { data: { id: 'task-new', title: state.payload.title }, error: null };
          }
          if (table === 'rule_runs') {
            return { data: { id: 'run-new', ...state.payload }, error: null };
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
          if (table === 'devices') {
            return { data: { id: DEVICE_ID }, error: null };
          }
          if (table === 'notifications') {
            return { data: { id: NOTIF_ID, read_at: '2026-12-05T18:00:00Z' }, error: null };
          }
          if (table === 'channels') {
            return { data: { id: CHANNEL_ID, workspace_id: WS_ID }, error: null };
          }
          if (table === 'rules') {
            if (state.op === 'update') {
              return { data: { id: RULE_ID, status: state.payload.status || ruleStatus }, error: null };
            }
            return {
              data: {
                id: RULE_ID,
                workspace_id: WS_ID,
                target_workspace_id: WS_ID,
                name: 'Auto follow-up',
                trigger_event: 'note.approved',
                action_type: 'create_task',
                action_config: { title: 'Follow up' },
                status: ruleStatus,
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

describe('Phase 4: communication and automation endpoints', () => {
  it('devices and notifications: register, list, mark read, and remove device', async () => {
    const app = createApp(TEST_CONFIG, createMockContext());
    const server = app.listen(0);
    try {
      const reg = await request(server, {
        method: 'POST',
        path: '/api/me/devices',
        headers: { Authorization: 'Bearer valid-token' },
        body: { push_token: 'ExponentPushToken[xxxxxxxx]', platform: 'android', device_name: 'Pixel' },
      });
      assert.equal(reg.status, 201);
      assert.equal(reg.body.device.platform, 'android');

      const notifs = await request(server, {
        path: '/api/me/notifications?unread=true',
        headers: { Authorization: 'Bearer valid-token' },
      });
      assert.equal(notifs.status, 200);
      assert.equal(notifs.body.notifications.length, 1);

      const readOne = await request(server, {
        method: 'POST',
        path: `/api/me/notifications/${NOTIF_ID}/read`,
        headers: { Authorization: 'Bearer valid-token' },
      });
      assert.equal(readOne.status, 200);
      assert.ok(readOne.body.notification.read_at);

      const readAll = await request(server, {
        method: 'POST',
        path: '/api/me/notifications/read-all',
        headers: { Authorization: 'Bearer valid-token' },
      });
      assert.equal(readAll.status, 200);

      const del = await request(server, {
        method: 'DELETE',
        path: `/api/me/devices/${DEVICE_ID}`,
        headers: { Authorization: 'Bearer valid-token' },
      });
      assert.equal(del.status, 200);
    } finally {
      server.close();
    }
  });

  it('channels and messages: list, create channel, list/post messages', async () => {
    const app = createApp(TEST_CONFIG, createMockContext());
    const server = app.listen(0);
    try {
      const ch = await request(server, {
        method: 'POST',
        path: `/api/workspaces/${WS_ID}/channels`,
        headers: { Authorization: 'Bearer valid-token' },
        body: { name: 'design-sync', kind: 'topic' },
      });
      assert.equal(ch.status, 201);

      const msgs = await request(server, {
        path: `/api/workspaces/${WS_ID}/channels/${CHANNEL_ID}/messages`,
        headers: { Authorization: 'Bearer valid-token' },
      });
      assert.equal(msgs.status, 200);
      assert.equal(msgs.body.messages.length, 1);

      const posted = await request(server, {
        method: 'POST',
        path: `/api/workspaces/${WS_ID}/channels/${CHANNEL_ID}/messages`,
        headers: { Authorization: 'Bearer valid-token' },
        body: { body: 'Approved!' },
      });
      assert.equal(posted.status, 201);
      assert.equal(posted.body.message.body, 'Approved!');
    } finally {
      server.close();
    }
  });

  it('rules: create, run, dry-run, and block paused rules', async () => {
    const activeApp = createApp(TEST_CONFIG, createMockContext({ role: 'owner', ruleStatus: 'active' }));
    const activeServer = activeApp.listen(0);
    try {
      const created = await request(activeServer, {
        method: 'POST',
        path: `/api/workspaces/${WS_ID}/rules`,
        headers: { Authorization: 'Bearer valid-token' },
        body: {
          name: 'Follow-up on approval',
          trigger_event: 'note.approved',
          action_type: 'create_task',
          action_config: { title: 'Follow up' },
        },
      });
      assert.equal(created.status, 201);

      const dryRun = await request(activeServer, {
        method: 'POST',
        path: `/api/workspaces/${WS_ID}/rules/${RULE_ID}/run`,
        headers: { Authorization: 'Bearer valid-token' },
        body: { dry_run: true },
      });
      assert.equal(dryRun.status, 200);
      assert.equal(dryRun.body.run.status, 'dry_run');

      const liveRun = await request(activeServer, {
        method: 'POST',
        path: `/api/workspaces/${WS_ID}/rules/${RULE_ID}/run`,
        headers: { Authorization: 'Bearer valid-token' },
        body: { dry_run: false },
      });
      assert.equal(liveRun.status, 200);
      assert.equal(liveRun.body.run.status, 'succeeded');
    } finally {
      activeServer.close();
    }

    const pausedApp = createApp(TEST_CONFIG, createMockContext({ role: 'owner', ruleStatus: 'paused' }));
    const pausedServer = pausedApp.listen(0);
    try {
      const blocked = await request(pausedServer, {
        method: 'POST',
        path: `/api/workspaces/${WS_ID}/rules/${RULE_ID}/run`,
        headers: { Authorization: 'Bearer valid-token' },
        body: { dry_run: false },
      });
      assert.equal(blocked.status, 409);
      assert.equal(blocked.body.error.code, 'rule_paused');
    } finally {
      pausedServer.close();
    }
  });
});
