import 'server-only';
import nodemailer from 'nodemailer';
import { getOrgSettings } from '@radiona/db';
import { decryptSecret } from './crypto';

/**
 * Email over agency-provided SMTP. Settings saved in the app win; otherwise the
 * SMTP_* environment is used. With neither, the message is logged so password
 * reset and invitations stay testable without a mail server.
 */
export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

interface SmtpConfig {
  host: string;
  port: number;
  user: string | null;
  pass: string | null;
  from: string;
}

const DEFAULT_FROM = 'radiona <no-reply@localhost>';

async function smtpConfig(): Promise<SmtpConfig | null> {
  const stored = await getOrgSettings();
  if (stored?.smtpHost) {
    return {
      host: stored.smtpHost,
      port: stored.smtpPort ?? 587,
      user: stored.smtpUser,
      pass: stored.smtpPass ? decryptSecret(stored.smtpPass) : null,
      from: stored.smtpFrom || process.env.SMTP_FROM || DEFAULT_FROM,
    };
  }
  const host = process.env.SMTP_HOST;
  if (!host) return null;
  return {
    host,
    port: Number.parseInt(process.env.SMTP_PORT || '587', 10),
    user: process.env.SMTP_USER || null,
    pass: process.env.SMTP_PASS || null,
    from: process.env.SMTP_FROM || DEFAULT_FROM,
  };
}

export async function isEmailConfigured(): Promise<boolean> {
  return (await smtpConfig()) !== null;
}

/** Sends, throwing on failure. Use only where the failure is itself the answer. */
export async function sendEmailOrThrow(message: EmailMessage): Promise<void> {
  const config = await smtpConfig();
  if (!config) {
    console.log(
      `[email:dev] SMTP not configured — would send to ${message.to}: "${message.subject}"\n${message.text ?? message.html}`,
    );
    return;
  }
  const transport = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.port === 465,
    auth: config.user && config.pass ? { user: config.user, pass: config.pass } : undefined,
    connectionTimeout: 10_000,
  });
  await transport.sendMail({ from: config.from, ...message });
}

/**
 * Sends without ever throwing: by the time we email, the mutation has already
 * committed, and a mail outage must not report that work as failed.
 */
export async function sendEmail(message: EmailMessage): Promise<boolean> {
  try {
    await sendEmailOrThrow(message);
    return true;
  } catch (error) {
    console.error(`[email] failed to send "${message.subject}":`, error);
    return false;
  }
}
