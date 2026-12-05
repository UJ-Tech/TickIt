const { AppError } = require('../middleware/errorHandler');
const { createAnonClient } = require('../config/supabase');
const logger = require('../utils/logger');

function sanitizeUserMetadata(user) {
  const meta = user?.user_metadata || user?.userMetadata || {};
  return {
    full_name: meta.full_name ?? null,
    name: meta.name ?? null,
    title: meta.title ?? null,
    avatar_url: meta.avatar_url ?? meta.picture ?? null,
  };
}

function sanitizeUser(user) {
  if (!user) {
    return null;
  }
  return {
    id: user.id,
    email: user.email,
    emailConfirmedAt: user.email_confirmed_at || user.emailConfirmedAt || null,
    // The display name lives on the auth metadata (set at sign-up or by
    // Google). Without it the app can only fall back to the email prefix.
    user_metadata: sanitizeUserMetadata(user),
  };
}

function sanitizeSession(session) {
  if (!session) {
    return null;
  }
  return {
    accessToken: session.access_token,
    refreshToken: session.refresh_token,
    expiresIn: session.expires_in,
    expiresAt: session.expires_at,
    tokenType: session.token_type || 'bearer',
  };
}

function createAuthService(config, options = {}) {
  const anonClient = options.anonClient || createAnonClient(config);

  async function signup({ email, password, name }) {
    const signUpPayload = name
      ? { email, password, options: { data: { name } } }
      : { email, password };
    const { data, error } = await anonClient.auth.signUp(signUpPayload);

    if (error) {
      logger.warn('Supabase signup failed', { status: error.status, code: error.code });
      if (error.status === 422 || error.code === 'weak_password') {
        throw new AppError(422, 'validation_failed', 'Password does not meet security requirements.');
      }
      // Avoid exposing whether an email is already registered
      throw new AppError(400, 'signup_failed', 'Unable to complete registration.');
    }

    return {
      user: sanitizeUser(data.user),
      session: sanitizeSession(data.session),
      requiresEmailVerification: !data.session,
    };
  }

  async function login({ email, password }) {
    const { data, error } = await anonClient.auth.signInWithPassword({ email, password });

    if (error || !data || !data.session || !data.user) {
      logger.warn('Supabase login failed', { status: error ? error.status : 401 });
      throw new AppError(401, 'invalid_credentials', 'Invalid email or password.');
    }

    return {
      user: sanitizeUser(data.user),
      session: sanitizeSession(data.session),
    };
  }

  async function refresh({ refreshToken }) {
    const { data, error } = await anonClient.auth.refreshSession({ refresh_token: refreshToken });

    if (error || !data || !data.session || !data.user) {
      logger.warn('Supabase refresh failed', { status: error ? error.status : 401 });
      throw new AppError(401, 'invalid_token', 'Invalid or expired refresh token.');
    }

    return {
      user: sanitizeUser(data.user),
      session: sanitizeSession(data.session),
    };
  }

  async function logout(userClient) {
    const { error } = await userClient.auth.signOut();
    if (error) {
      logger.warn('Supabase logout returned error', { status: error.status });
      throw new AppError(400, 'logout_failed', 'Unable to complete logout.');
    }
    return {
      message: 'Logged out successfully.',
    };
  }

  async function forgotPassword({ email, redirectTo }) {
    const optionsArg = redirectTo ? { redirectTo } : undefined;
    const { error } = await anonClient.auth.resetPasswordForEmail(email, optionsArg);

    if (error) {
      // Log internally but return generic 200 to prevent email enumeration
      logger.warn('Supabase resetPasswordForEmail failed', { status: error.status });
    }

    return {
      message: 'If an account with that email exists, a password recovery link has been sent.',
    };
  }

  async function resetPassword(userClient, { password }) {
    const { data, error } = await userClient.auth.updateUser({ password });

    if (error || !data || !data.user) {
      logger.warn('Supabase updateUser password failed', { status: error ? error.status : 400 });
      if (error && error.code === 'same_password') {
        throw new AppError(
          422,
          'password_unchanged',
          'Choose a password different from your current one.'
        );
      }
      throw new AppError(400, 'password_reset_failed', 'Unable to update password.');
    }

    return {
      message: 'Password updated successfully.',
      user: sanitizeUser(data.user),
    };
  }

    /**
   * Change the password of the signed-in account. The current password is
   * re-checked against Supabase Auth first, so a borrowed unlocked phone
   * cannot be used to take the account over.
   */
  async function changePassword(userClient, { email, currentPassword, newPassword }) {
    const { data, error } = await anonClient.auth.signInWithPassword({
      email,
      password: currentPassword,
    });

    if (error || !data || !data.session) {
      logger.warn('Password change rejected: current password mismatch', {
        status: error ? error.status : 401,
      });
      throw new AppError(
        401,
        'invalid_current_password',
        'Current password is incorrect.'
      );
    }

    return resetPassword(userClient, { password: newPassword });
  }

  return {
    signup,
    login,
    refresh,
    logout,
    forgotPassword,
    resetPassword,
    changePassword,
  };
}

module.exports = { createAuthService, sanitizeUser };

