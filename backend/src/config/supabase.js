const { createClient } = require('@supabase/supabase-js');

/**
 * Creates the base Supabase client using the publishable key (sb_publishable_...).
 * Suitable for public auth operations (signUp, signInWithPassword, resetPasswordForEmail).
 */
function createAnonClient(config) {
  return createClient(config.supabaseUrl, config.supabasePublishableKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  });
}

/**
 * Creates a per-request, user-scoped Supabase client.
 * Attaches the user's Bearer token so PostgreSQL RLS policies evaluate as that user.
 * Never uses the service-role key.
 */
function createUserClient(config, accessToken) {
  if (!accessToken || typeof accessToken !== 'string') {
    throw new Error('Access token is required to create a user-scoped Supabase client');
  }

  return createClient(config.supabaseUrl, config.supabasePublishableKey, {
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  });
}

/**
 * Creates a privileged client for a short-lived server job. This must never
 * be used for a user request: the secret/service-role key bypasses RLS.
 */
function createAdminClient(config) {
  if (!config.supabaseSecretKey) {
    throw new Error(
      'SUPABASE_SECRET_KEY (or legacy SUPABASE_SERVICE_ROLE_KEY) is required for account-deletion jobs.',
    );
  }

  return createClient(config.supabaseUrl, config.supabaseSecretKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  });
}

module.exports = {
  createAnonClient,
  createUserClient,
  createAdminClient,
};

