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

  // `EMAIL_PROVIDER` wins; otherwise infer from whichever credentials exist so a
  // single SMTP_HOST (Brevo, Mailgun, SES) is enough to switch transports.
  const emailProvider =
    envSource.EMAIL_PROVIDER ||
    (envSource.SMTP_HOST ? 'smtp' : envSource.RESEND_API_KEY ? 'resend' : 'log');

  if (!['log', 'resend', 'smtp'].includes(emailProvider)) {
    throw new Error('Invalid EMAIL_PROVIDER: use log, resend, or smtp');
  }

  const smtpPort = Number(envSource.SMTP_PORT || 587);
  if (!Number.isInteger(smtpPort) || smtpPort < 1 || smtpPort > 65535) {
    throw new Error('Invalid SMTP_PORT: must be an integer between 1 and 65535');
  }

  if (emailProvider === 'smtp') {
    const missingSmtp = ['SMTP_HOST', 'SMTP_USER', 'SMTP_PASS'].filter(
      (key) => !envSource[key] || String(envSource[key]).trim() === '',
    );

    if (missingSmtp.length > 0) {
      throw new Error(`Missing SMTP configuration: ${missingSmtp.join(', ')}`);
    }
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
    emailProvider,
    emailApiKey: envSource.RESEND_API_KEY || envSource.EMAIL_API_KEY || '',
    emailFrom: envSource.EMAIL_FROM || 'Tickit <no-reply@tickit.app>',
    smtpHost: String(envSource.SMTP_HOST || '').trim(),
    smtpPort,
    // 465 is implicit TLS; 587 and 25 upgrade with STARTTLS.
    smtpSecure: String(envSource.SMTP_SECURE || '').toLowerCase() === 'true' || smtpPort === 465,
    smtpUser: String(envSource.SMTP_USER || '').trim(),
    smtpPass: String(envSource.SMTP_PASS || ''),
    appDeepLinkBase: envSource.APP_DEEP_LINK_BASE || 'com.tickit.app://',
  });
}

module.exports = { loadConfig };

