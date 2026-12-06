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
const FILE_ID = '33333333-3333-3333-3333-333333333333';
const EXPORT_ID = '44444444-4444-4444-4444-444444444444';
const DELETION_ID = '55555555-5555-5555-5555-555555555555';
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

function createMockContext({ hasScheduledDeletion = false } = {}) {
  const user = { id: USER_ID, email: 'owner@example.com' };
  let deletionRequestedAt = hasScheduledDeletion ? '2026-12-05T00:00:00Z' : null;
  let deletionScheduledFor = hasScheduledDeletion ? '2026-12-19T00:00:00Z' : null;
  let deletionStatus = hasScheduledDeletion ? 'scheduled' : null;

  const anonClient = {
    auth: {
      getUser: async (token) =>
        token === 'valid-token'
          ? { data: { user }, error: null }
          : { data: { user: null }, error: { message: 'Invalid' } },
    },
  };

  const userClient = {
    storage: {
      from: () => ({
        createSignedUploadUrl: async (path) => ({
          data: { signedUrl: `https://example.supabase.co/storage/v1/upload/sign/attachments/${path}`, token: 'upload-tok' },
          error: null,
        }),
        createSignedUrl: async (path) => ({
          data: { signedUrl: `https://example.supabase.co/storage/v1/object/sign/attachments/${path}?token=dl` },
          error: null,
        }),
      }),
    },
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
        or: () => chain,
        is: () => chain,
        order: () => chain,
        limit: () => chain,
        then: (resolve) => {
          if (table === 'tasks') return Promise.resolve({ data: [{ id: 't1', title: 'Roadmap review' }], error: null }).then(resolve);
          if (table === 'notes') return Promise.resolve({ data: [{ id: 'n1', title: 'Roadmap notes' }], error: null }).then(resolve);
          if (table === 'boards') return Promise.resolve({ data: [], error: null }).then(resolve);
          if (table === 'workspaces') return Promise.resolve({ data: [{ id: WS_ID, name: 'Design Core' }], error: null }).then(resolve);
          if (table === 'files') return Promise.resolve({ data: [{ id: FILE_ID, file_name: 'spec.pdf' }], error: null }).then(resolve);
          if (table === 'export_jobs') return Promise.resolve({ data: [{ id: EXPORT_ID, format: 'json', status: 'ready' }], error: null }).then(resolve);
          return Promise.resolve({ data: [], error: null }).then(resolve);
        },
        single: async () => {
          if (table === 'files') return { data: { id: FILE_ID, scan_status: 'pending', ...state.payload }, error: null };
          if (table === 'export_jobs') return { data: { id: EXPORT_ID, ...state.payload }, error: null };
          if (table === 'deletion_jobs') {
            return {
              data: { id: DELETION_ID, ...state.payload },
              error: null,
            };
          }
          return { data: null, error: { message: 'not_found' } };
        },
        maybeSingle: async () => {
          if (table === 'memberships') {
            return {
              data: { id: 'mem-1', workspace_id: WS_ID, user_id: USER_ID, role: 'owner', status: 'active' },
              error: null,
            };
          }
          if (table === 'profiles') {
            if (state.op === 'update') {
              if (Object.hasOwn(state.payload, 'deletion_requested_at')) {
                deletionRequestedAt = state.payload.deletion_requested_at;
              }
              if (Object.hasOwn(state.payload, 'deletion_scheduled_for')) {
                deletionScheduledFor = state.payload.deletion_scheduled_for;
              }
            }
            return {
              data: {
                id: USER_ID,
                email: user.email,
                deletion_requested_at: deletionRequestedAt,
                deletion_scheduled_for: deletionScheduledFor,
              },
              error: null,
            };
          }
          if (table === 'user_preferences') return { data: { theme: 'light' }, error: null };
          if (table === 'files') return { data: { id: FILE_ID, storage_path: `${WS_ID}/spec.pdf`, scan_status: 'clean' }, error: null };
          if (table === 'deletion_jobs') {
            if (state.op === 'update' && state.payload.status) {
              deletionStatus = state.payload.status;
            }
            return {
              data: deletionScheduledFor
                ? { id: DELETION_ID, status: deletionStatus, scheduled_for: deletionScheduledFor }
                : null,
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

describe('Phase 5: search, files, exports, and account deletion', () => {
  it('GET /search and files CRUD work for workspace members', async () => {
    const app = createApp(TEST_CONFIG, createMockContext());
    const server = app.listen(0);
    try {
      const badSearch = await request(server, {
        path: `/api/workspaces/${WS_ID}/search`,
        headers: { Authorization: 'Bearer valid-token' },
      });
      assert.equal(badSearch.status, 422);

      const search = await request(server, {
        path: `/api/workspaces/${WS_ID}/search?q=Roadmap`,
        headers: { Authorization: 'Bearer valid-token' },
      });
      assert.equal(search.status, 200);
      assert.equal(search.body.tasks.length, 1);
      assert.equal(search.body.notes.length, 1);

      const tooLarge = await request(server, {
        method: 'POST',
        path: `/api/workspaces/${WS_ID}/files/upload-url`,
        headers: { Authorization: 'Bearer valid-token' },
        body: {
          file_name: 'huge.pdf',
          mime_type: 'application/pdf',
          size_bytes: 16 * 1024 * 1024,
        },
      });
      assert.equal(tooLarge.status, 422);

      const badMime = await request(server, {
        method: 'POST',
        path: `/api/workspaces/${WS_ID}/files/upload-url`,
        headers: { Authorization: 'Bearer valid-token' },
        body: {
          file_name: 'clip.mp4',
          mime_type: 'video/mp4',
          size_bytes: 1024,
        },
      });
      assert.equal(badMime.status, 422);

      const uploadUrl = await request(server, {
        method: 'POST',
        path: `/api/workspaces/${WS_ID}/files/upload-url`,
        headers: { Authorization: 'Bearer valid-token' },
        body: {
          file_name: 'spec.pdf',
          mime_type: 'application/pdf',
          size_bytes: 1024,
        },
      });
      assert.equal(uploadUrl.status, 201);
      assert.ok(uploadUrl.body.signedUrl.includes('attachments'));

      const downloadUrl = await request(server, {
        path: `/api/workspaces/${WS_ID}/files/${FILE_ID}/download-url`,
        headers: { Authorization: 'Bearer valid-token' },
      });
      assert.equal(downloadUrl.status, 200);
      assert.ok(downloadUrl.body.signedUrl.includes('attachments'));

      const fileCreate = await request(server, {
        method: 'POST',
        path: `/api/workspaces/${WS_ID}/files`,
        headers: { Authorization: 'Bearer valid-token' },
        body: {
          file_name: 'spec.pdf',
          mime_type: 'application/pdf',
          size_bytes: 1024,
          storage_path: `${WS_ID}/spec.pdf`,
        },
      });
      assert.equal(fileCreate.status, 201);
      assert.equal(fileCreate.body.file.file_name, 'spec.pdf');

      const fileDel = await request(server, {
        method: 'DELETE',
        path: `/api/workspaces/${WS_ID}/files/${FILE_ID}`,
        headers: { Authorization: 'Bearer valid-token' },
      });
      assert.equal(fileDel.status, 200);
      assert.equal(fileDel.body.deleted, true);
    } finally {
      server.close();
    }
  });

  it('POST /api/me/exports and /api/me/delete schedule/cancel work', async () => {
    const app = createApp(TEST_CONFIG, createMockContext({ hasScheduledDeletion: false }));
    const server = app.listen(0);
    try {
      const exp = await request(server, {
        method: 'POST',
        path: '/api/me/exports',
        headers: { Authorization: 'Bearer valid-token' },
        body: { format: 'json' },
      });
      assert.equal(exp.status, 201);
      assert.equal(exp.body.exportJob.status, 'ready');
      assert.equal(exp.body.exportJob.payload.workspaces.length, 1);

      const del = await request(server, {
        method: 'POST',
        path: '/api/me/delete',
        headers: { Authorization: 'Bearer valid-token' },
        body: { reason: 'Testing' },
      });
      assert.equal(del.status, 201);
      assert.equal(del.body.deletion.status, 'scheduled');
      assert.ok(del.body.deletion.requested_at);
      assert.ok(del.body.deletion.scheduled_for);
    } finally {
      server.close();
    }

    const cancelApp = createApp(TEST_CONFIG, createMockContext({ hasScheduledDeletion: true }));
    const cancelServer = cancelApp.listen(0);
    try {
      const cancelled = await request(cancelServer, {
        method: 'POST',
        path: '/api/me/delete/cancel',
        headers: { Authorization: 'Bearer valid-token' },
      });
      assert.equal(cancelled.status, 200);
      assert.equal(cancelled.body.deletion.status, 'cancelled');
    } finally {
      cancelServer.close();
    }
  });
});
