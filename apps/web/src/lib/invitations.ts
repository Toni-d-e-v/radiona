import 'server-only';
import { randomBytes } from 'node:crypto';
import { createInvitation, type CreateInvitationInput } from '@radiona/db';
import { isEmailConfigured, sendEmail } from './email';
import { escapeHtml } from '@radiona/shared';
import { appUrl } from './urls';

/** Create an invitation and email it. Returns what to tell the inviter. */
export async function issueInvitation(
  input: Omit<CreateInvitationInput, 'token' | 'expiresAt'>,
): Promise<string> {
  const token = randomBytes(32).toString('hex');
  await createInvitation({
    ...input,
    token,
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
  });
  const link = `${appUrl()}/invite/${token}`;
  const sent = await sendEmail({
    to: input.email,
    subject: 'You have been invited to radiona',
    text: `You have been invited. Accept here: ${link}`,
    html: `<p>You have been invited to a radiona workspace.</p><p><a href="${link}">${link}</a></p>`,
  });
  // Without working email the link would be lost, so hand it to the inviter.
  if (!sent || !(await isEmailConfigured())) {
    return `Email isn’t set up, so send ${input.email} this link yourself: ${link}`;
  }
  return `Invitation sent to ${input.email}.`;
}

/**
 * One portal invitation covering several projects: a row per project (so each is
 * revocable and expires on its own) but a single email. Accepting the link joins
 * all of them.
 */
export async function issueClientInvitation(input: {
  orgId: string;
  email: string;
  invitedBy: string;
  projectIds: string[];
  clientName: string;
}): Promise<string> {
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const tokens = input.projectIds.map(() => randomBytes(32).toString('hex'));
  for (const [index, projectId] of input.projectIds.entries()) {
    await createInvitation({
      orgId: input.orgId,
      email: input.email,
      invitedBy: input.invitedBy,
      projectId,
      memberRole: 'client_guest',
      token: tokens[index] ?? randomBytes(32).toString('hex'),
      expiresAt,
    });
  }
  const link = `${appUrl()}/invite/${tokens[0]}`;
  const sent = await sendEmail({
    to: input.email,
    subject: `Your ${input.clientName} portal`,
    text: `You have been given access to ${input.clientName}'s projects. Accept here: ${link}`,
    html: `<p>You have been given access to ${escapeHtml(input.clientName)}’s projects.</p><p><a href="${link}">${link}</a></p>`,
  });
  if (!sent || !(await isEmailConfigured())) {
    return `Email isn’t set up, so send ${input.email} this link yourself: ${link}`;
  }
  return `Invitation sent to ${input.email}.`;
}
