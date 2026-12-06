const dotenv = require('dotenv');

dotenv.config({ quiet: true });

const REQUIRED_VARS = ['SUPABASE_URL', 'SUPABASE_PUBLISHABLE_KEY'];

function parseCsvList(value, fallback = []) {
  if (!value || typeof value !== 'string') {
    return fallback;
  }
  return value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

/**
 * Validates and normalizes environment configuration.
 * Throws an Error if required variables are missing or invalid.
 */
function loadConfig(envSource = process.env) {
  const missing = REQUIRED_VARS.filter((key) => {
    const val = envSource[key];
    return !val || String(val).trim() === '';
  });

  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }

  let supabaseUrl;
  try {
    supabaseUrl = new URL(envSource.SUPABASE_URL);
  } catch {
    throw new Error('Invalid SUPABASE_URL: must be a valid URL');
  }

  if (supabaseUrl.protocol !== 'https:' && supabaseUrl.protocol !== 'http:') {
    throw new Error('Invalid SUPABASE_URL: protocol must be http or https');
  }

  const port = Number(envSource.PORT || 4000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('Invalid PORT: must be an integer between 1 and 65535');
  }

  return Object.freeze({
    nodeEnv: envSource.NODE_ENV || 'development',
    port,
    allowedOrigins: parseCsvList(envSource.ALLOWED_ORIGINS, []),
    supabaseUrl: supabaseUrl.origin,
    supabasePublishableKey: String(envSource.SUPABASE_PUBLISHABLE_KEY).trim(),
    // This key is intentionally optional for the HTTP API. It is only needed
    // by the separately scheduled account-deletion worker, where it is used
    // to call Supabase Auth's admin delete endpoint. Keep it out of the app
    // and normal request handling so RLS remains in force there.
    supabaseSecretKey: String(
      envSource.SUPABASE_SECRET_KEY || envSource.SUPABASE_SERVICE_ROLE_KEY || '',
    ).trim(),
    accountDeletionGraceDays: (() => {
      const days = Number(envSource.ACCOUNT_DELETION_GRACE_DAYS || 14);
      if (!Number.isInteger(days) || days < 1 || days > 90) {
        throw new Error('Invalid ACCOUNT_DELETION_GRACE_DAYS: must be an integer between 1 and 90');
      }
      return days;
    })(),
    passwordResetRedirectUrls: parseCsvList(envSource.PASSWORD_RESET_REDIRECT_URLS, []),
    emailProvider: envSource.EMAIL_PROVIDER || (envSource.RESEND_API_KEY ? 'resend' : 'log'),
    emailApiKey: envSource.RESEND_API_KEY || envSource.EMAIL_API_KEY || '',
    emailFrom: envSource.EMAIL_FROM || 'Tickit <no-reply@tickit.app>',
    appDeepLinkBase: envSource.APP_DEEP_LINK_BASE || 'com.tickit.app://',
  });
}

module.exports = { loadConfig };

