import 'server-only';
import nodemailer from 'nodemailer';

/**
 * Minimal email sender over agency-provided SMTP. If SMTP is not configured
 * (common in local dev), it logs the message instead of sending, so flows like
 * password reset and invitations remain testable without a mail server.
 *
 * Per-org SMTP (org_settings) overrides env config in a later phase; for now it
 * reads the process env from `.env` (§9).
 */
export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

function transportFromEnv(): nodemailer.Transporter | null {
  const host = process.env.SMTP_HOST;
  if (!host) return null;
  const port = Number.parseInt(process.env.SMTP_PORT ?? '587', 10);
  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth:
      process.env.SMTP_USER && process.env.SMTP_PASS
        ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
        : undefined,
  });
}

export async function sendEmail(message: EmailMessage): Promise<void> {
  const transport = transportFromEnv();
  const from = process.env.SMTP_FROM ?? 'radiona <no-reply@localhost>';

  if (!transport) {
    console.log(
      `[email:dev] SMTP not configured — would send to ${message.to}: "${message.subject}"\n${message.text ?? message.html}`,
    );
    return;
  }

  await transport.sendMail({
    from,
    to: message.to,
    subject: message.subject,
    html: message.html,
    text: message.text,
  });
}
