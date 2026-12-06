const { describe, it } = require('node:test');
const assert = require('node:assert/strict');

const { loadConfig } = require('../src/config/env');
const { createMailService } = require('../src/services/mail.service');

const BASE_ENV = {
  NODE_ENV: 'test',
  SUPABASE_URL: 'https://example.supabase.co',
  SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test_key',
};

const BREVO_ENV = {
  ...BASE_ENV,
  EMAIL_PROVIDER: 'smtp',
  SMTP_HOST: 'smtp-relay.brevo.com',
  SMTP_PORT: '587',
  SMTP_USER: 'studio@example.com',
  SMTP_PASS: 'brevo-smtp-key',
  EMAIL_FROM: 'Tickit <hello@example.com>',
};

describe('mail service', () => {
  it('logs instead of sending when no provider is configured', async () => {
    const service = createMailService(loadConfig(BASE_ENV));

    assert.equal(service.provider, 'log');

    const result = await service.sendEmail({
      to: 'a@example.com',
      subject: 'Hello',
      text: 'Body',
    });

    assert.deepEqual(result, { sent: true, transport: 'log' });
  });

  it('infers SMTP from SMTP_HOST and sends the invite through the relay', async () => {
    const config = loadConfig(BREVO_ENV);
    assert.equal(config.emailProvider, 'smtp');
    assert.equal(config.smtpHost, 'smtp-relay.brevo.com');
    assert.equal(config.smtpPort, 587);
    assert.equal(config.smtpSecure, false);

    const sent = [];
    const transporter = {
      sendMail: async (message) => {
        sent.push(message);
        return { messageId: 'brevo-1' };
      },
    };

    const service = createMailService(config, { transporter });
    const result = await service.sendWorkspaceInvite({
      to: 'teammate@example.com',
      workspaceName: 'Studio',
      role: 'member',
      inviteToken: 'invite-token',
    });

    assert.deepEqual(result, {
      sent: true,
      transport: 'smtp',
      id: 'brevo-1',
    });
    assert.equal(sent.length, 1);
    assert.equal(sent[0].from, 'Tickit <hello@example.com>');
    assert.equal(sent[0].to, 'teammate@example.com');
    assert.match(sent[0].subject, /Studio/);
    assert.match(sent[0].text, /invite-token/);
  });

  it('reports a delivery failure without throwing into the request', async () => {
    const transporter = {
      sendMail: async () => {
        throw new Error('relay rejected the message');
      },
    };

    const service = createMailService(loadConfig(BREVO_ENV), { transporter });
    const result = await service.sendExportReady({
      to: 'a@example.com',
      format: 'json',
      exportId: 'export-1',
    });

    assert.equal(result.sent, false);
    assert.equal(result.transport, 'smtp');
    assert.match(result.reason, /relay rejected/);
  });

  it('refuses an SMTP provider without credentials', () => {
    assert.throws(
      () =>
        loadConfig({
          ...BASE_ENV,
          EMAIL_PROVIDER: 'smtp',
          SMTP_HOST: 'smtp-relay.brevo.com',
        }),
      /Missing SMTP configuration: SMTP_USER, SMTP_PASS/,
    );
  });

  it('uses implicit TLS on port 465', () => {
    const config = loadConfig({ ...BREVO_ENV, SMTP_PORT: '465' });
    assert.equal(config.smtpSecure, true);
  });
});
