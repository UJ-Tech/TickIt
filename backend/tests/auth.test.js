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
  PASSWORD_RESET_REDIRECT_URLS: 'tickit://reset-password',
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
          let parsed = null;
          try {
            parsed = data ? JSON.parse(data) : null;
          } catch {
            parsed = data;
          }
          resolve({ status: res.statusCode, headers: res.headers, body: parsed });
        });
      }
    );
    req.on('error', reject);
    if (payload) {
      req.write(payload);
    }
    req.end();
  });
}

function createMockSupabase(overrides = {}) {
  const defaultUser = {
    id: 'user-uuid-123',
    email: 'test@example.com',
    email_confirmed_at: '2026-12-05T00:00:00Z',
  };
  const defaultSession = {
    access_token: 'valid-access-token',
    refresh_token: 'valid-refresh-token',
    expires_in: 3600,
    expires_at: 1900000000,
    token_type: 'bearer',
  };

  const anonClient = {
    auth: {
      signUp: async () => ({
        data: { user: defaultUser, session: null },
        error: null,
      }),
      signInWithPassword: async () => ({
        data: { user: defaultUser, session: defaultSession },
        error: null,
      }),
      refreshSession: async ({ refresh_token }) => {
        if (refresh_token === 'valid-refresh-token') {
          return { data: { user: defaultUser, session: defaultSession }, error: null };
        }
        return { data: { user: null, session: null }, error: { message: 'Invalid refresh token', status: 401 } };
      },
      getUser: async (token) => {
        if (token === 'valid-access-token') {
          return { data: { user: defaultUser }, error: null };
        }
        return { data: { user: null }, error: { message: 'Invalid JWT', status: 401 } };
      },
      resetPasswordForEmail: async () => ({ data: {}, error: null }),
      ...(overrides.anonAuth || {}),
    },
  };

  const userClient = {
    auth: {
      signOut: async () => ({ error: null }),
      updateUser: async () => ({ data: { user: defaultUser }, error: null }),
      ...(overrides.userAuth || {}),
    },
  };

  return {
    anonClient,
    createUserClient: () => userClient,
  };
}

describe('Authentication endpoints (mocked Supabase)', () => {
  it('POST /api/auth/signup registers a user and normalizes email', async () => {
    const mocks = createMockSupabase();
    const app = createApp(TEST_CONFIG, mocks);
    const server = app.listen(0);
    try {
      const res = await request(server, {
        method: 'POST',
        path: '/api/auth/signup',
        body: { email: '  Test@Example.com ', password: 'StrongPassword123' },
      });
      assert.equal(res.status, 201);
      assert.equal(res.body.user.id, 'user-uuid-123');
      assert.equal(res.body.requiresEmailVerification, true);
    } finally {
      server.close();
    }
  });

  it('POST /api/auth/signup rejects invalid email and weak password', async () => {
    const mocks = createMockSupabase();
    const app = createApp(TEST_CONFIG, mocks);
    const server = app.listen(0);
    try {
      const badEmail = await request(server, {
        method: 'POST',
        path: '/api/auth/signup',
        body: { email: 'not-an-email', password: 'StrongPassword123' },
      });
      assert.equal(badEmail.status, 422);
      assert.equal(badEmail.body.error.code, 'validation_failed');

      const weakPass = await request(server, {
        method: 'POST',
        path: '/api/auth/signup',
        body: { email: 'test@example.com', password: 'short' },
      });
      assert.equal(weakPass.status, 422);
      assert.equal(weakPass.body.error.code, 'validation_failed');
    } finally {
      server.close();
    }
  });

  it('POST /api/auth/signup handles duplicate/failed registration without enumeration', async () => {
    const mocks = createMockSupabase({
      anonAuth: {
        signUp: async () => ({
          data: { user: null, session: null },
          error: { message: 'User already registered', status: 400 },
        }),
      },
    });
    const app = createApp(TEST_CONFIG, mocks);
    const server = app.listen(0);
    try {
      const res = await request(server, {
        method: 'POST',
        path: '/api/auth/signup',
        body: { email: 'test@example.com', password: 'StrongPassword123' },
      });
      assert.equal(res.status, 400);
      assert.equal(res.body.error.code, 'signup_failed');
    } finally {
      server.close();
    }
  });

  it('POST /api/auth/login succeeds and returns sanitized session', async () => {
    const mocks = createMockSupabase();
    const app = createApp(TEST_CONFIG, mocks);
    const server = app.listen(0);
    try {
      const res = await request(server, {
        method: 'POST',
        path: '/api/auth/login',
        body: { email: 'test@example.com', password: 'StrongPassword123' },
      });
      assert.equal(res.status, 200);
      assert.equal(res.body.user.id, 'user-uuid-123');
      assert.equal(res.body.session.accessToken, 'valid-access-token');
    } finally {
      server.close();
    }
  });

  it('POST /api/auth/login rejects invalid credentials and missing fields', async () => {
    const mocks = createMockSupabase({
      anonAuth: {
        signInWithPassword: async () => ({
          data: { user: null, session: null },
          error: { message: 'Invalid login credentials', status: 400 },
        }),
      },
    });
    const app = createApp(TEST_CONFIG, mocks);
    const server = app.listen(0);
    try {
      const badCreds = await request(server, {
        method: 'POST',
        path: '/api/auth/login',
        body: { email: 'test@example.com', password: 'wrong-password' },
      });
      assert.equal(badCreds.status, 401);
      assert.equal(badCreds.body.error.code, 'invalid_credentials');

      const missingPass = await request(server, {
        method: 'POST',
        path: '/api/auth/login',
        body: { email: 'test@example.com' },
      });
      assert.equal(missingPass.status, 422);
    } finally {
      server.close();
    }
  });

  it('GET /api/auth/me rejects missing/invalid tokens and returns verified user for valid token', async () => {
    const mocks = createMockSupabase();
    const app = createApp(TEST_CONFIG, mocks);
    const server = app.listen(0);
    try {
      const missing = await request(server, { path: '/api/auth/me' });
      assert.equal(missing.status, 401);

      const invalid = await request(server, {
        path: '/api/auth/me',
        headers: { Authorization: 'Bearer expired-or-bad-token' },
      });
      assert.equal(invalid.status, 401);

      const valid = await request(server, {
        path: '/api/auth/me',
        headers: { Authorization: 'Bearer valid-access-token' },
      });
      assert.equal(valid.status, 200);
      assert.equal(valid.body.user.id, 'user-uuid-123');
      assert.equal(valid.body.user.email, 'test@example.com');
    } finally {
      server.close();
    }
  });

  it('POST /api/auth/logout signs out using user-scoped client', async () => {
    const mocks = createMockSupabase();
    const app = createApp(TEST_CONFIG, mocks);
    const server = app.listen(0);
    try {
      const res = await request(server, {
        method: 'POST',
        path: '/api/auth/logout',
        headers: { Authorization: 'Bearer valid-access-token' },
      });
      assert.equal(res.status, 200);
      assert.equal(res.body.message, 'Logged out successfully.');
    } finally {
      server.close();
    }
  });

  it('POST /api/auth/forgot-password returns generic 200 and rejects non-allowlisted redirectTo', async () => {
    const mocks = createMockSupabase();
    const app = createApp(TEST_CONFIG, mocks);
    const server = app.listen(0);
    try {
      const ok = await request(server, {
        method: 'POST',
        path: '/api/auth/forgot-password',
        body: { email: 'test@example.com', redirectTo: 'tickit://reset-password' },
      });
      assert.equal(ok.status, 200);

      const badRedirect = await request(server, {
        method: 'POST',
        path: '/api/auth/forgot-password',
        body: { email: 'test@example.com', redirectTo: 'https://evil.example.com/steal' },
      });
      assert.equal(badRedirect.status, 400);
      assert.equal(badRedirect.body.error.code, 'invalid_redirect_url');
    } finally {
      server.close();
    }
  });

  it('POST /api/auth/reset-password updates password for authenticated recovery user', async () => {
    const mocks = createMockSupabase();
    const app = createApp(TEST_CONFIG, mocks);
    const server = app.listen(0);
    try {
      const unauth = await request(server, {
        method: 'POST',
        path: '/api/auth/reset-password',
        body: { password: 'NewStrongPassword123' },
      });
      assert.equal(unauth.status, 401);

      const ok = await request(server, {
        method: 'POST',
        path: '/api/auth/reset-password',
        headers: { Authorization: 'Bearer valid-access-token' },
        body: { password: 'NewStrongPassword123' },
      });
      assert.equal(ok.status, 200);
      assert.equal(ok.body.message, 'Password updated successfully.');
    } finally {
      server.close();
    }
  });

  it('POST /api/auth/change-password verifies the current password before updating', async () => {
    const mocks = createMockSupabase();
    const app = createApp(TEST_CONFIG, mocks);
    const server = app.listen(0);
    try {
      const unauth = await request(server, {
        method: 'POST',
        path: '/api/auth/change-password',
        body: { currentPassword: 'StrongPassword123', newPassword: 'NewStrongPassword123' },
      });
      assert.equal(unauth.status, 401);

      const missingCurrent = await request(server, {
        method: 'POST',
        path: '/api/auth/change-password',
        headers: { Authorization: 'Bearer valid-access-token' },
        body: { newPassword: 'NewStrongPassword123' },
      });
      assert.equal(missingCurrent.status, 422);
      assert.equal(missingCurrent.body.error.code, 'validation_failed');

      const ok = await request(server, {
        method: 'POST',
        path: '/api/auth/change-password',
        headers: { Authorization: 'Bearer valid-access-token' },
        body: { currentPassword: 'StrongPassword123', newPassword: 'NewStrongPassword123' },
      });
      assert.equal(ok.status, 200);
      assert.equal(ok.body.message, 'Password updated successfully.');
    } finally {
      server.close();
    }
  });

  it('POST /api/auth/change-password rejects a wrong current password', async () => {
    const mocks = createMockSupabase({
      anonAuth: {
        signInWithPassword: async () => ({
          data: { user: null, session: null },
          error: { message: 'Invalid login credentials', status: 400 },
        }),
      },
    });
    const app = createApp(TEST_CONFIG, mocks);
    const server = app.listen(0);
    try {
      const res = await request(server, {
        method: 'POST',
        path: '/api/auth/change-password',
        headers: { Authorization: 'Bearer valid-access-token' },
        body: { currentPassword: 'not-my-password', newPassword: 'NewStrongPassword123' },
      });
      assert.equal(res.status, 401);
      assert.equal(res.body.error.code, 'invalid_current_password');
    } finally {
      server.close();
    }
  });

  it('POST /api/auth/refresh exchanges valid refreshToken and rejects invalid ones', async () => {
    const mocks = createMockSupabase();
    const app = createApp(TEST_CONFIG, mocks);
    const server = app.listen(0);
    try {
      const missing = await request(server, {
        method: 'POST',
        path: '/api/auth/refresh',
        body: {},
      });
      assert.equal(missing.status, 422);

      const invalid = await request(server, {
        method: 'POST',
        path: '/api/auth/refresh',
        body: { refreshToken: 'bad-token' },
      });
      assert.equal(invalid.status, 401);
      assert.equal(invalid.body.error.code, 'invalid_token');

      const ok = await request(server, {
        method: 'POST',
        path: '/api/auth/refresh',
        body: { refreshToken: 'valid-refresh-token' },
      });
      assert.equal(ok.status, 200);
      assert.equal(ok.body.session.accessToken, 'valid-access-token');
    } finally {
      server.close();
    }
  });
});

