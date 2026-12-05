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

module.exports = {
  createAnonClient,
  createUserClient,
};

