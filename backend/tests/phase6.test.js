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

const USER_ID = '11111111-1111-1111-1111-111111111111';
const OTHER_USER_ID = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
const WS_ID = '22222222-2222-2222-2222-222222222222';
const WS_OTHER = '33333333-3333-3333-3333-333333333333';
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

function makeChain(result) {
  const chain = {
    _result: result,
    select() { return chain; },
    insert() { return chain; },
    update() { return chain; },
    delete() { return chain; },
    eq() { return chain; },
    is() { return chain; },
    order() { return chain; },
    maybeSingle: async () => chain._result,
    single: async () => chain._result,
    then(resolve, reject) { return Promise.resolve(chain._result).then(resolve, reject); },
  };
  // make awaitable for list queries (no maybeSingle/single called)
  return chain;
}

function createMockContext({ role = 'owner', membershipFound = true, taskActive = true, commentOwnedBy = USER_ID } = {}) {
  const user = { id: USER_ID, email: 'u@example.com' };
  const anonClient = {
    auth: {
      getUser: async (token) => token === 'valid-token'
        ? { data: { user }, error: null }
        : { data: { user: null }, error: { message: 'Invalid' } },
    },
  };

  const membership = { id: 'mem-1', workspace_id: WS_ID, user_id: USER_ID, role, status: 'active' };
  const boardRow = { id: BOARD_ID, workspace_id: WS_ID, title: 'Board', description: null, kind: 'kanban', created_by: USER_ID, created_at: 't', updated_at: 't' };
  const colRow = { id: COL_ID, workspace_id: WS_ID, board_id: BOARD_ID, title: 'Todo', position: 0, created_at: 't', updated_at: 't' };
  const taskRow = { id: TASK_ID, workspace_id: WS_ID, board_id: BOARD_ID, column_id: COL_ID, title: 'Task', description: null, status: 'todo', priority: 'medium', due_at: null, position: 0, created_by: USER_ID, assigned_to: null, created_at: 't', updated_at: 't' };
  const noteRow = { id: NOTE_ID, workspace_id: WS_ID, title: 'Note', content: '', created_by: USER_ID, created_at: 't', updated_at: 't' };
  const commentRow = { id: COMMENT_ID, workspace_id: WS_ID, task_id: TASK_ID, user_id: commentOwnedBy, parent_comment_id: null, content: 'hi', created_at: 't', updated_at: 't' };

  const userClient = {
    from(table) {
      // default results per table/op pattern; tests rely on maybeSingle/single/await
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
          if (!membershipFound || state.filters.workspace_id !== WS_ID) return { data: null, error: null };
          return { data: membership, error: null };
        }
        if (table === 'boards') {
          if (state.op === 'insert') return { data: { ...boardRow, ...(state.payload || {}) }, error: null };
          if (state.op === 'select' && state.filters.id === undefined) return { data: [boardRow], error: null };
          if (state.filters.id && state.filters.id !== BOARD_ID) return { data: null, error: null };
          return { data: state.op === 'delete' ? { id: BOARD_ID } : { ...boardRow, ...(state.payload || {}) }, error: null };
        }
        if (table === 'board_columns') {
          if (state.op === 'insert') return { data: { ...colRow, ...(state.payload || {}) }, error: null };
          if (state.op === 'select' && state.filters.id === undefined) return { data: [colRow], error: null };
          if (state.filters.id && state.filters.id !== COL_ID) return { data: null, error: null };
          return { data: state.op === 'delete' ? { id: COL_ID } : { ...colRow, ...(state.payload || {}) }, error: null };
        }
        if (table === 'tasks') {
          if (state.op === 'insert') return { data: { ...taskRow, ...(state.payload || {}) }, error: null };
          if (state.op === 'select' && state.filters.id === undefined) return { data: [taskRow], error: null };
          if (state.filters.id && state.filters.id !== TASK_ID) return { data: null, error: null };
          if (!taskActive) return { data: null, error: null };
          return { data: state.op === 'delete' ? { id: TASK_ID } : { ...taskRow, ...(state.payload || {}) }, error: null };
        }
        if (table === 'notes') {
          if (state.op === 'insert') return { data: { ...noteRow, ...(state.payload || {}) }, error: null };
          if (state.op === 'select' && state.filters.id === undefined) return { data: [noteRow], error: null };
          if (state.filters.id && state.filters.id !== NOTE_ID) return { data: null, error: null };
          return { data: state.op === 'delete' ? { id: NOTE_ID } : { ...noteRow, ...(state.payload || {}) }, error: null };
        }
        if (table === 'task_comments') {
          if (state.op === 'insert') return { data: { ...commentRow, ...(state.payload || {}), user_id: USER_ID }, error: null };
          if (state.op === 'select' && state.filters.id === undefined) return { data: [commentRow], error: null };
          if (state.filters.id && state.filters.id !== COMMENT_ID) return { data: null, error: null };
          return { data: state.op === 'delete' ? { id: COMMENT_ID } : { ...commentRow, ...(state.payload || {}) }, error: null };
        }
        return { data: null, error: null };
      }
      return chain;
    },
  };

  return { anonClient, createUserClient: () => userClient };
}

describe('Phase 6 boards/tasks/notes/comments (mocked Supabase)', () => {
  it('rejects unauthenticated and non-member access', async () => {
    const app = createApp(TEST_CONFIG, createMockContext());
    const server = app.listen(0);
    try {
      const unauth = await request(server, { path: `/api/workspaces/${WS_ID}/boards` });
      assert.equal(unauth.status, 401);

      const app2 = createApp(TEST_CONFIG, createMockContext({ membershipFound: false }));
      const server2 = app2.listen(0);
      try {
        const forbidden = await request(server2, { path: `/api/workspaces/${WS_ID}/boards`, headers: { Authorization: 'Bearer valid-token' } });
        assert.equal(forbidden.status, 403);
      } finally { server2.close(); }
    } finally { server.close(); }
  });

  it('boards: create/list/get/patch/soft-delete and validation', async () => {
    const app = createApp(TEST_CONFIG, createMockContext());
    const server = app.listen(0);
    try {
      const bad = await request(server, { method: 'POST', path: `/api/workspaces/${WS_ID}/boards`, headers: { Authorization: 'Bearer valid-token' }, body: { title: '' } });
      assert.equal(bad.status, 422);

      const created = await request(server, { method: 'POST', path: `/api/workspaces/${WS_ID}/boards`, headers: { Authorization: 'Bearer valid-token' }, body: { title: 'Roadmap', kind: 'kanban' } });
      assert.equal(created.status, 201);
      assert.equal(created.body.board.title, 'Roadmap');

      const list = await request(server, { path: `/api/workspaces/${WS_ID}/boards`, headers: { Authorization: 'Bearer valid-token' } });
      assert.equal(list.status, 200);
      assert.equal(list.body.boards.length, 1);

      const got = await request(server, { path: `/api/workspaces/${WS_ID}/boards/${BOARD_ID}`, headers: { Authorization: 'Bearer valid-token' } });
      assert.equal(got.status, 200);

      const patched = await request(server, { method: 'PATCH', path: `/api/workspaces/${WS_ID}/boards/${BOARD_ID}`, headers: { Authorization: 'Bearer valid-token' }, body: { title: 'Roadmap 2' } });
      assert.equal(patched.status, 200);
      assert.equal(patched.body.board.title, 'Roadmap 2');

      const del = await request(server, { method: 'DELETE', path: `/api/workspaces/${WS_ID}/boards/${BOARD_ID}`, headers: { Authorization: 'Bearer valid-token' } });
      assert.equal(del.status, 200);
      assert.equal(del.body.deleted, true);
    } finally { server.close(); }
  });

  it('board columns: create/list/patch/delete and invalid board id', async () => {
    const app = createApp(TEST_CONFIG, createMockContext());
    const server = app.listen(0);
    try {
      const badId = await request(server, { path: `/api/workspaces/${WS_ID}/boards/not-a-uuid/columns`, headers: { Authorization: 'Bearer valid-token' } });
      assert.equal(badId.status, 400);

      const created = await request(server, { method: 'POST', path: `/api/workspaces/${WS_ID}/boards/${BOARD_ID}/columns`, headers: { Authorization: 'Bearer valid-token' }, body: { title: 'Todo', position: 0 } });
      assert.equal(created.status, 201);

      const list = await request(server, { path: `/api/workspaces/${WS_ID}/boards/${BOARD_ID}/columns`, headers: { Authorization: 'Bearer valid-token' } });
      assert.equal(list.status, 200);
      assert.equal(list.body.columns[0].id, COL_ID);

      const patched = await request(server, { method: 'PATCH', path: `/api/workspaces/${WS_ID}/boards/${BOARD_ID}/columns/${COL_ID}`, headers: { Authorization: 'Bearer valid-token' }, body: { title: 'Doing' } });
      assert.equal(patched.status, 200);

      const del = await request(server, { method: 'DELETE', path: `/api/workspaces/${WS_ID}/boards/${BOARD_ID}/columns/${COL_ID}`, headers: { Authorization: 'Bearer valid-token' } });
      assert.equal(del.status, 200);
    } finally { server.close(); }
  });

  it('tasks: create/list/get/patch/delete, validation and filter validation', async () => {
    const app = createApp(TEST_CONFIG, createMockContext());
    const server = app.listen(0);
    try {
      const bad = await request(server, { method: 'POST', path: `/api/workspaces/${WS_ID}/tasks`, headers: { Authorization: 'Bearer valid-token' }, body: { title: 'x', status: 'nope' } });
      assert.equal(bad.status, 422);

      const badFilter = await request(server, { path: `/api/workspaces/${WS_ID}/tasks?status=bad`, headers: { Authorization: 'Bearer valid-token' } });
      assert.equal(badFilter.status, 400);

      const created = await request(server, { method: 'POST', path: `/api/workspaces/${WS_ID}/tasks`, headers: { Authorization: 'Bearer valid-token' }, body: { title: 'Ship', board_id: BOARD_ID, column_id: COL_ID, priority: 'high' } });
      assert.equal(created.status, 201);
      assert.equal(created.body.task.title, 'Ship');

      const list = await request(server, { path: `/api/workspaces/${WS_ID}/tasks?board_id=${BOARD_ID}`, headers: { Authorization: 'Bearer valid-token' } });
      assert.equal(list.status, 200);
      assert.equal(list.body.tasks.length, 1);

      const got = await request(server, { path: `/api/workspaces/${WS_ID}/tasks/${TASK_ID}`, headers: { Authorization: 'Bearer valid-token' } });
      assert.equal(got.status, 200);

      const patched = await request(server, { method: 'PATCH', path: `/api/workspaces/${WS_ID}/tasks/${TASK_ID}`, headers: { Authorization: 'Bearer valid-token' }, body: { status: 'in_progress' } });
      assert.equal(patched.status, 200);

      const del = await request(server, { method: 'DELETE', path: `/api/workspaces/${WS_ID}/tasks/${TASK_ID}`, headers: { Authorization: 'Bearer valid-token' } });
      assert.equal(del.status, 200);
    } finally { server.close(); }
  });

  it('notes: CRUD + validation', async () => {
    const app = createApp(TEST_CONFIG, createMockContext());
    const server = app.listen(0);
    try {
      const bad = await request(server, { method: 'POST', path: `/api/workspaces/${WS_ID}/notes`, headers: { Authorization: 'Bearer valid-token' }, body: {} });
      assert.equal(bad.status, 422);

      const created = await request(server, { method: 'POST', path: `/api/workspaces/${WS_ID}/notes`, headers: { Authorization: 'Bearer valid-token' }, body: { title: 'N1', content: 'hello' } });
      assert.equal(created.status, 201);

      const list = await request(server, { path: `/api/workspaces/${WS_ID}/notes`, headers: { Authorization: 'Bearer valid-token' } });
      assert.equal(list.status, 200);

      const patched = await request(server, { method: 'PATCH', path: `/api/workspaces/${WS_ID}/notes/${NOTE_ID}`, headers: { Authorization: 'Bearer valid-token' }, body: { content: 'updated' } });
      assert.equal(patched.status, 200);

      const del = await request(server, { method: 'DELETE', path: `/api/workspaces/${WS_ID}/notes/${NOTE_ID}`, headers: { Authorization: 'Bearer valid-token' } });
      assert.equal(del.status, 200);
    } finally { server.close(); }
  });

  it('task comments: list/create/patch author/delete rules', async () => {
    const app = createApp(TEST_CONFIG, createMockContext());
    const server = app.listen(0);
    try {
      const bad = await request(server, { method: 'POST', path: `/api/workspaces/${WS_ID}/tasks/${TASK_ID}/comments`, headers: { Authorization: 'Bearer valid-token' }, body: { content: '' } });
      assert.equal(bad.status, 422);

      const created = await request(server, { method: 'POST', path: `/api/workspaces/${WS_ID}/tasks/${TASK_ID}/comments`, headers: { Authorization: 'Bearer valid-token' }, body: { content: 'hello' } });
      assert.equal(created.status, 201);

      const list = await request(server, { path: `/api/workspaces/${WS_ID}/tasks/${TASK_ID}/comments`, headers: { Authorization: 'Bearer valid-token' } });
      assert.equal(list.status, 200);
      assert.equal(list.body.comments.length, 1);

      const patched = await request(server, { method: 'PATCH', path: `/api/workspaces/${WS_ID}/tasks/${TASK_ID}/comments/${COMMENT_ID}`, headers: { Authorization: 'Bearer valid-token' }, body: { content: 'edited' } });
      assert.equal(patched.status, 200);

      const del = await request(server, { method: 'DELETE', path: `/api/workspaces/${WS_ID}/tasks/${TASK_ID}/comments/${COMMENT_ID}`, headers: { Authorization: 'Bearer valid-token' } });
      assert.equal(del.status, 200);
    } finally { server.close(); }
  });

  it('task comments: non-author cannot edit content; admin can soft-delete', async () => {
    // non-author, member role
    const app = createApp(TEST_CONFIG, createMockContext({ role: 'member', commentOwnedBy: OTHER_USER_ID }));
    const server = app.listen(0);
    try {
      const edit = await request(server, { method: 'PATCH', path: `/api/workspaces/${WS_ID}/tasks/${TASK_ID}/comments/${COMMENT_ID}`, headers: { Authorization: 'Bearer valid-token' }, body: { content: 'nope' } });
      assert.equal(edit.status, 403);

      const del = await request(server, { method: 'DELETE', path: `/api/workspaces/${WS_ID}/tasks/${TASK_ID}/comments/${COMMENT_ID}`, headers: { Authorization: 'Bearer valid-token' } });
      assert.equal(del.status, 403);
    } finally { server.close(); }

    // admin can soft-delete other's comment
    const app2 = createApp(TEST_CONFIG, createMockContext({ role: 'admin', commentOwnedBy: OTHER_USER_ID }));
    const server2 = app2.listen(0);
    try {
      const del = await request(server2, { method: 'DELETE', path: `/api/workspaces/${WS_ID}/tasks/${TASK_ID}/comments/${COMMENT_ID}`, headers: { Authorization: 'Bearer valid-token' } });
      assert.equal(del.status, 200);
    } finally { server2.close(); }
  });

  it('enforces role restrictions for hard deletes', async () => {
    const app = createApp(TEST_CONFIG, createMockContext({ role: 'member' }));
    const server = app.listen(0);
    try {
      const hardBoard = await request(server, { method: 'DELETE', path: `/api/workspaces/${WS_ID}/boards/${BOARD_ID}/permanent`, headers: { Authorization: 'Bearer valid-token' } });
      assert.equal(hardBoard.status, 403);
      const hardTask = await request(server, { method: 'DELETE', path: `/api/workspaces/${WS_ID}/tasks/${TASK_ID}/permanent`, headers: { Authorization: 'Bearer valid-token' } });
      assert.equal(hardTask.status, 403);
    } finally { server.close(); }
  });
});
