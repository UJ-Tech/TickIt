const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { loadConfig } = require('../src/config/env');
const { createApp } = require('../src/app');

const TEST_CONFIG = loadConfig({
  NODE_ENV: 'test', PORT: '4000', ALLOWED_ORIGINS: 'http://localhost:8081',
  SUPABASE_URL: 'https://example.supabase.co', SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test_key',
});

const USER_ID = '11111111-1111-1111-1111-111111111111';
const OTHER_USER_ID = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
const WS_ID = '22222222-2222-2222-2222-222222222222';
const BOARD_ID = '44444444-4444-4444-4444-444444444444';
const COL_ID = '55555555-5555-5555-5555-555555555555';
const TASK_ID = '66666666-6666-6666-6666-666666666666';
const NOTE_ID = '77777777-7777-7777-7777-777777777777';
const COMMENT_ID = '88888888-8888-8888-8888-888888888888';

function request(server, { method = 'GET', path = '/', headers = {}, body = null }) {
  return new Promise((resolve, reject) => {
    const address = server.address();
    const payload = body ? JSON.stringify(body) : null;
    const req = http.request(
      { hostname: '127.0.0.1', port: address.port, path, method,
        headers: { ...(payload ? { 'Content-Type': 'application/json' } : {}), ...headers } },
      (res) => {
        let data = '';
        res.on('data', (c) => (data += c));
        res.on('end', () => resolve({ status: res.statusCode, body: data ? JSON.parse(data) : null }));
      }
    );
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

function createMockContext(opts = {}) {
  const role = opts.role || 'owner';
  const membershipFound = opts.membershipFound !== false;
  const taskActive = opts.taskActive !== false;
  const commentOwnedBy = opts.commentOwnedBy || USER_ID;
  const boardBelongs = opts.boardBelongs !== false;
  const taskBelongs = opts.taskBelongs !== false;
  const noteBelongs = opts.noteBelongs !== false;
  const columnDetachError = opts.columnDetachError || null;
  const assignedMemberExists = opts.assignedMemberExists !== false;

  const user = { id: USER_ID, email: 'u@example.com' };
  const anonClient = {
    auth: { getUser: async (token) => token === 'valid-token' ? { data: { user }, error: null } : { data: { user: null }, error: { message: 'Invalid' } } },
  };

  const membership = { id: 'mem-1', workspace_id: WS_ID, user_id: USER_ID, role, status: 'active' };
  const boardRow = { id: BOARD_ID, workspace_id: WS_ID, title: 'Board', description: null, kind: 'kanban', created_by: USER_ID, created_at: 't', updated_at: 't' };
  const colRow = { id: COL_ID, workspace_id: WS_ID, board_id: BOARD_ID, title: 'Todo', position: 0, created_at: 't', updated_at: 't' };
  const taskRow = { id: TASK_ID, workspace_id: WS_ID, board_id: BOARD_ID, column_id: COL_ID, title: 'Task', description: null, status: 'todo', priority: 'medium', due_at: null, position: 0, created_by: USER_ID, assigned_to: null, created_at: 't', updated_at: 't' };
  const noteRow = { id: NOTE_ID, workspace_id: WS_ID, title: 'Note', content: '', created_by: USER_ID, created_at: 't', updated_at: 't' };
  const commentRow = { id: COMMENT_ID, workspace_id: WS_ID, task_id: TASK_ID, user_id: commentOwnedBy, parent_comment_id: null, content: 'hi', created_at: 't', updated_at: 't' };

  const calls = { taskUpdates: [] };

  const userClient = {
    from(table) {
      const state = { table, filters: {}, op: 'select', payload: null };
      const chain = {
        select() { return chain; },
        insert(payload) { state.op = 'insert'; state.payload = payload; return chain; },
        update(payload) { state.op = 'update'; state.payload = payload; return chain; },
        delete() { state.op = 'delete'; return chain; },
        eq(col, val) { state.filters[col] = val; return chain; },
        is() { return chain; },
        order() { return chain; },
        maybeSingle: async () => resolve(),
        single: async () => resolve(),
        then(resolveP, rejectP) { return Promise.resolve(resolve()).then(resolveP, rejectP); },
      };
      function resolve() {
        if (table === 'memberships') {
          // workspace membership check (has user_id filter) or assignee validation (may have different user_id)
          if (state.filters.user_id && state.filters.user_id !== USER_ID) {
            return assignedMemberExists ? { data: { id: 'mem-other' }, error: null } : { data: null, error: null };
          }
          if (!membershipFound || (state.filters.workspace_id && state.filters.workspace_id !== WS_ID)) return { data: null, error: null };
          return { data: membership, error: null };
        }
        if (table === 'boards') {
          if (state.op === 'insert') return { data: { ...boardRow, ...(state.payload || {}) }, error: null };
          if (state.op === 'select' && state.filters.id === undefined) return { data: [boardRow], error: null };
          if (state.filters.id && state.filters.id !== BOARD_ID) return { data: null, error: null };
          if (!boardBelongs || (state.filters.workspace_id && state.filters.workspace_id !== WS_ID)) return { data: null, error: null };
          return { data: state.op === 'delete' ? { id: BOARD_ID } : { ...boardRow, ...(state.payload || {}) }, error: null };
        }
        if (table === 'board_columns') {
          if (state.op === 'insert') return { data: { ...colRow, ...(state.payload || {}) }, error: null };
          if (state.op === 'select' && state.filters.id === undefined) return { data: [colRow], error: null };
          if (state.filters.id && state.filters.id !== COL_ID) return { data: null, error: null };
          if (!boardBelongs) return { data: null, error: null };
          return { data: state.op === 'delete' ? { id: COL_ID } : { ...colRow, ...(state.payload || {}) }, error: null };
        }
        if (table === 'tasks') {
          if (state.op === 'update' && state.filters.column_id) {
            calls.taskUpdates.push({ payload: state.payload, filters: { ...state.filters } });
            if (columnDetachError) return { data: null, error: { code: '42501', message: columnDetachError } };
            return { data: [], error: null };
          }
          if (state.op === 'insert') return { data: { ...taskRow, ...(state.payload || {}) }, error: null };
          if (state.op === 'select' && state.filters.id === undefined) return { data: [taskRow], error: null };
          if (state.filters.id && state.filters.id !== TASK_ID) return { data: null, error: null };
          if (!taskActive || !taskBelongs || (state.filters.workspace_id && state.filters.workspace_id !== WS_ID)) return { data: null, error: null };
          return { data: state.op === 'delete' ? { id: TASK_ID } : { ...taskRow, ...(state.payload || {}) }, error: null };
        }
        if (table === 'notes') {
          if (state.op === 'insert') return { data: { ...noteRow, ...(state.payload || {}) }, error: null };
          if (state.op === 'select' && state.filters.id === undefined) return { data: [noteRow], error: null };
          if (state.filters.id && state.filters.id !== NOTE_ID) return { data: null, error: null };
          if (!noteBelongs || (state.filters.workspace_id && state.filters.workspace_id !== WS_ID)) return { data: null, error: null };
          return { data: state.op === 'delete' ? { id: NOTE_ID } : { ...noteRow, ...(state.payload || {}) }, error: null };
        }
        if (table === 'task_comments') {
          if (state.op === 'insert') return { data: { ...commentRow, ...(state.payload || {}), user_id: USER_ID }, error: null };
          if (state.op === 'select' && state.filters.id === undefined) return { data: [commentRow], error: null };
          if (state.filters.id && state.filters.id !== COMMENT_ID) return { data: null, error: null };
          if (!taskActive) return { data: null, error: null };
          return { data: state.op === 'delete' ? { id: COMMENT_ID } : { ...commentRow, ...(state.payload || {}) }, error: null };
        }
        return { data: null, error: null };
      }
      return chain;
    },
  };

  return { anonClient, createUserClient: () => userClient, calls };
}

describe('Phase 6 security/quality fixes (mocked Supabase)', () => {
  it('rejects guest writes', async () => {
    const ctx = createMockContext({ role: 'guest' });
    const app = createApp(TEST_CONFIG, ctx);
    const server = app.listen(0);
    try {
      const res = await request(server, { method: 'POST', path: `/api/workspaces/${WS_ID}/tasks`, headers: { Authorization: 'Bearer valid-token' }, body: { title: 'x' } });
      assert.equal(res.status, 403);
    } finally { server.close(); }
  });

  it('rejects cross-workspace resource access by UUID', async () => {
    const ctx = createMockContext({ taskBelongs: false });
    const app = createApp(TEST_CONFIG, ctx);
    const server = app.listen(0);
    try {
      const res = await request(server, { path: `/api/workspaces/${WS_ID}/tasks/${TASK_ID}`, headers: { Authorization: 'Bearer valid-token' } });
      assert.equal(res.status, 404);
    } finally { server.close(); }
  });

  it('validates invalid task board/column combinations and invalid position', async () => {
    const app = createApp(TEST_CONFIG, createMockContext());
    const server = app.listen(0);
    try {
      const badCombo = await request(server, { method: 'POST', path: `/api/workspaces/${WS_ID}/tasks`, headers: { Authorization: 'Bearer valid-token' }, body: { title: 'x', board_id: null, column_id: COL_ID } });
      assert.equal(badCombo.status, 422);
      const badPos = await request(server, { method: 'POST', path: `/api/workspaces/${WS_ID}/tasks`, headers: { Authorization: 'Bearer valid-token' }, body: { title: 'x', position: -1 } });
      assert.equal(badPos.status, 422);
    } finally { server.close(); }
  });

  it('rejects assigned_to that is not an active workspace member', async () => {
    const app = createApp(TEST_CONFIG, createMockContext({ assignedMemberExists: false }));
    const server = app.listen(0);
    try {
      const res = await request(server, { method: 'POST', path: `/api/workspaces/${WS_ID}/tasks`, headers: { Authorization: 'Bearer valid-token' }, body: { title: 'x', assigned_to: OTHER_USER_ID } });
      assert.equal(res.status, 422);
      assert.equal(res.body.error.code, 'validation_failed');
    } finally { server.close(); }
  });

  it('column soft-delete detaches tasks and reports success', async () => {
    const ctx = createMockContext();
    const app = createApp(TEST_CONFIG, ctx);
    const server = app.listen(0);
    try {
      const res = await request(server, { method: 'DELETE', path: `/api/workspaces/${WS_ID}/boards/${BOARD_ID}/columns/${COL_ID}`, headers: { Authorization: 'Bearer valid-token' } });
      assert.equal(res.status, 200);
      assert.deepEqual(res.body, { deleted: true, id: COL_ID });
      assert.equal(ctx.calls.taskUpdates.length > 0, true);
      assert.deepEqual(ctx.calls.taskUpdates[0].payload, { column_id: null });
    } finally { server.close(); }
  });

  it('column soft-delete fails safely when task detachment fails', async () => {
    const ctx = createMockContext({ columnDetachError: 'permission denied' });
    const app = createApp(TEST_CONFIG, ctx);
    const server = app.listen(0);
    try {
      const res = await request(server, { method: 'DELETE', path: `/api/workspaces/${WS_ID}/boards/${BOARD_ID}/columns/${COL_ID}`, headers: { Authorization: 'Bearer valid-token' } });
      assert.equal(res.status, 403);
      assert.notEqual(res.body.error.message.includes('permission denied'), true);
      assert.equal(res.body.error.message, 'You do not have permission to perform this action.');
    } finally { server.close(); }
  });

  it('comment PATCH edits content only; DELETE soft-deletes with standard response', async () => {
    const app = createApp(TEST_CONFIG, createMockContext());
    const server = app.listen(0);
    try {
      const badPatch = await request(server, { method: 'PATCH', path: `/api/workspaces/${WS_ID}/tasks/${TASK_ID}/comments/${COMMENT_ID}`, headers: { Authorization: 'Bearer valid-token' }, body: { deleted_at: true } });
      assert.equal(badPatch.status, 422);

      const patch = await request(server, { method: 'PATCH', path: `/api/workspaces/${WS_ID}/tasks/${TASK_ID}/comments/${COMMENT_ID}`, headers: { Authorization: 'Bearer valid-token' }, body: { content: 'edited' } });
      assert.equal(patch.status, 200);
      assert.equal(patch.body.comment.content, 'edited');

      const del = await request(server, { method: 'DELETE', path: `/api/workspaces/${WS_ID}/tasks/${TASK_ID}/comments/${COMMENT_ID}`, headers: { Authorization: 'Bearer valid-token' } });
      assert.equal(del.status, 200);
      assert.deepEqual(del.body, { deleted: true, id: COMMENT_ID });
    } finally { server.close(); }
  });

  it('comment permanent delete is admin-only and works for admin', async () => {
    const memberApp = createApp(TEST_CONFIG, createMockContext({ role: 'member' }));
    const memberServer = memberApp.listen(0);
    try {
      const forbidden = await request(memberServer, { method: 'DELETE', path: `/api/workspaces/${WS_ID}/tasks/${TASK_ID}/comments/${COMMENT_ID}/permanent`, headers: { Authorization: 'Bearer valid-token' } });
      assert.equal(forbidden.status, 403);
    } finally { memberServer.close(); }

    const adminApp = createApp(TEST_CONFIG, createMockContext({ role: 'admin' }));
    const adminServer = adminApp.listen(0);
    try {
      const ok = await request(adminServer, { method: 'DELETE', path: `/api/workspaces/${WS_ID}/tasks/${TASK_ID}/comments/${COMMENT_ID}/permanent`, headers: { Authorization: 'Bearer valid-token' } });
      assert.equal(ok.status, 200);
      assert.deepEqual(ok.body, { deleted: true, id: COMMENT_ID });
    } finally { adminServer.close(); }
  });

  it('returns sanitized DB errors (no internal schema/message leakage)', async () => {
    const ctx = createMockContext();
    // force an internal DB error on task create
    const origFrom = ctx.createUserClient().from;
    const badClient = {
      from(table) {
        const chain = origFrom(table);
        if (table === 'tasks') {
          return {
            select() { return this; }, insert() { return this; }, update() { return this; }, delete() { return this; }, eq() { return this; }, is() { return this; }, order() { return this; },
            single: async () => ({ data: null, error: { code: 'XX000', message: 'relation secret_table does not exist' } }),
            maybeSingle: async () => ({ data: null, error: { code: 'XX000', message: 'relation secret_table does not exist' } }),
            then(r) { return Promise.resolve({ data: null, error: { code: 'XX000', message: 'relation secret_table does not exist' } }).then(r); }
          };
        }
        return chain;
      }
    };
    const app = createApp(TEST_CONFIG, { anonClient: ctx.anonClient, createUserClient: () => badClient });
    const server = app.listen(0);
    try {
      const res = await request(server, { method: 'POST', path: `/api/workspaces/${WS_ID}/tasks`, headers: { Authorization: 'Bearer valid-token' }, body: { title: 'x' } });
      assert.equal(res.status, 500);
      assert.equal(res.body.error.message, 'Unable to create task.');
      assert.equal(JSON.stringify(res.body).includes('secret_table'), false);
    } finally { server.close(); }
  });
});
