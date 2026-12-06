const nodemailer = require('nodemailer');

const logger = require('../utils/logger');

/**
 * Transactional email service.
 *
 * Three transports, chosen by `EMAIL_PROVIDER` (or inferred from the credentials
 * that exist):
 *
 * - `smtp`   — any SMTP relay, including Brevo (`smtp-relay.brevo.com:587`),
 *              Mailgun, SES, or a company mail server.
 * - `resend` — Resend's HTTPS API.
 * - `log`    — structured logging, the default in local and test runs so an
 *              invite flow never fails just because mail is unconfigured.
 */
function createMailService(config = {}, overrides = {}) {
  const provider =
    config.emailProvider || (config.emailApiKey ? 'resend' : 'log');
  const apiKey = config.emailApiKey || '';
  const from = config.emailFrom || 'Tickit <no-reply@tickit.app>';
  const deepLinkBase = (config.appDeepLinkBase || 'tickit://').replace(/\/+$/, '');

  const smtpTransport =
    overrides.transporter ||
    (provider === 'smtp'
      ? nodemailer.createTransport({
          host: config.smtpHost,
          port: config.smtpPort || 587,
          secure: Boolean(config.smtpSecure),
          auth: {
            user: config.smtpUser,
            pass: config.smtpPass,
          },
        })
      : null);

  async function sendViaSmtp({ to, subject, text, html }) {
    try {
      const info = await smtpTransport.sendMail({
        from,
        to,
        subject,
        text,
        html,
      });

      return { sent: true, transport: 'smtp', id: info?.messageId || null };
    } catch (err) {
      logger.warn('SMTP delivery failed', { errorMessage: err.message });
      return { sent: false, transport: 'smtp', reason: err.message };
    }
  }

  async function sendViaResend({ to, subject, text, html }) {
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

  async function sendEmail({ to, subject, text, html }) {
    if (!to) return { sent: false, reason: 'missing_recipient' };

    if (provider === 'smtp' && smtpTransport) {
      return sendViaSmtp({ to, subject, text, html });
    }

    if (provider === 'resend' && apiKey) {
      return sendViaResend({ to, subject, text, html });
    }

    logger.info('Email queued (log transport)', { to, subject });
    return { sent: true, transport: 'log' };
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
    provider,
    sendEmail,
    sendWorkspaceInvite,
    sendExportReady,
  };
}

module.exports = { createMailService };
