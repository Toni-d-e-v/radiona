import 'server-only';
import { createNotification, getUserById, type NotificationType } from '@radiona/db';
import { escapeHtml } from '@radiona/shared';
import { sendEmail } from './email';
import { appUrl } from './urls';

/** In-app notification plus email. Links differ because guests live in the portal. */
export async function notifyUser(
  userId: string,
  input: {
    type: NotificationType;
    title: string;
    body?: string;
    staffLink: string;
    clientLink?: string;
  },
): Promise<void> {
  const user = await getUserById(userId);
  if (!user) return;
  const link = user.kind === 'client' ? (input.clientLink ?? '/portal') : input.staffLink;
  await createNotification({
    userId,
    type: input.type,
    title: input.title,
    body: input.body?.slice(0, 140),
    link,
  });
  if (!user.emailNotifications) return;
  const url = `${appUrl()}${link}`;
  await sendEmail({
    to: user.email,
    subject: input.title,
    text: `${input.title}\n\n${input.body ?? ''}\n\nView: ${url}`,
    html:
      `<p>${escapeHtml(input.title)}</p>` +
      (input.body ? `<blockquote>${escapeHtml(input.body)}</blockquote>` : '') +
      `<p><a href="${escapeHtml(url)}">View in radiona</a></p>`,
  });
}
