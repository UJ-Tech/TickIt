const logger = require('../utils/logger');

/**
 * Transactional email service.
 *
 * Uses Resend HTTPS API when `EMAIL_API_KEY` (or `RESEND_API_KEY`) is configured,
 * and falls back to structured logging in local/test environments so flows never
 * fail when mail credentials are not set.
 */
function createMailService(config = {}) {
  const provider = config.emailProvider || (config.emailApiKey ? 'resend' : 'log');
  const apiKey = config.emailApiKey || '';
  const from = config.emailFrom || 'Tickit <no-reply@tickit.app>';
  const deepLinkBase = (config.appDeepLinkBase || 'tickit://').replace(/\/+$/, '');

  async function sendEmail({ to, subject, text, html }) {
    if (!to) return { sent: false, reason: 'missing_recipient' };

    if (provider !== 'resend' || !apiKey) {
      logger.info('Email queued (log transport)', { to, subject });
      return { sent: true, transport: 'log' };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        signal: controller.signal,
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ from, to: [to], subject, text, html }),
      });

      if (!res.ok) {
        logger.warn('Resend API returned non-2xx', { status: res.status });
        return { sent: false, transport: 'resend', status: res.status };
      }

      const data = await res.json().catch(() => ({}));
      return { sent: true, transport: 'resend', id: data.id || null };
    } catch (err) {
      logger.warn('Email delivery failed', { errorMessage: err.message });
      return { sent: false, transport: 'resend', reason: err.message };
    } finally {
      clearTimeout(timer);
    }
  }

  async function sendWorkspaceInvite({ to, workspaceName, role, inviteToken }) {
    const joinUrl = `${deepLinkBase}/join-workspace?token=${encodeURIComponent(inviteToken)}`;
    const subject = `You're invited to ${workspaceName || 'a Tickit workspace'}`;
    const text = [
      `You have been invited to join "${workspaceName || 'Workspace'}" as ${role || 'member'}.`,
      '',
      `Open in Tickit: ${joinUrl}`,
      `Or paste this invite code in the app: ${inviteToken}`,
    ].join('\n');

    const html = `<p>You have been invited to join <strong>${workspaceName || 'Workspace'}</strong> as <strong>${role || 'member'}</strong>.</p>
<p><a href="${joinUrl}">Open Tickit to accept invite</a></p>
<p>Fallback invite code: <code>${inviteToken}</code></p>`;

    return sendEmail({ to, subject, text, html });
  }

  async function sendExportReady({ to, format, exportId }) {
    const subject = `Your Tickit ${String(format || 'json').toUpperCase()} export is ready`;
    const text = `Your Tickit personal archive export (${exportId}) is ready in Settings & Privacy.`;
    const html = `<p>Your Tickit personal archive export (<code>${exportId}</code>) is ready in <strong>Settings &amp; Privacy</strong>.</p>`;

    return sendEmail({ to, subject, text, html });
  }

  return {
    sendEmail,
    sendWorkspaceInvite,
    sendExportReady,
  };
}

module.exports = { createMailService };
