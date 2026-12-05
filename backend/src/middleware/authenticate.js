const { AppError } = require('../middleware/errorHandler');
const { createAnonClient, createUserClient } = require('../config/supabase');

/**
 * Authoritative server-side Bearer token verification using Supabase Auth.
 * Attaches req.user, req.accessToken, and a per-request user-scoped req.supabase client.
 */
function createAuthenticateMiddleware(config, options = {}) {
  const anonClient = options.anonClient || createAnonClient(config);
  const userClientFactory = options.createUserClient || createUserClient;

  return async function authenticate(req, res, next) {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader || typeof authHeader !== 'string') {
        return next(new AppError(401, 'unauthorized', 'Missing Authorization header.'));
      }

      const parts = authHeader.split(' ');
      if (parts.length !== 2 || parts[0] !== 'Bearer' || !parts[1].trim()) {
        return next(new AppError(401, 'unauthorized', 'Invalid Authorization header format.'));
      }

      const token = parts[1].trim();
      const { data, error } = await anonClient.auth.getUser(token);

      if (error || !data || !data.user) {
        return next(new AppError(401, 'unauthorized', 'Invalid or expired authentication token.'));
      }

      req.user = {
        id: data.user.id,
        email: data.user.email,
        emailConfirmedAt: data.user.email_confirmed_at || null,
        user_metadata: {
          full_name: data.user.user_metadata?.full_name ?? null,
          name: data.user.user_metadata?.name ?? null,
          title: data.user.user_metadata?.title ?? null,
          avatar_url:
            data.user.user_metadata?.avatar_url ??
            data.user.user_metadata?.picture ??
            null,
        },
      };
      req.accessToken = token;
      req.supabase = userClientFactory(config, token);

      return next();
    } catch (err) {
      return next(err);
    }
  };
}

module.exports = { createAuthenticateMiddleware };

