'use server';

import { randomBytes } from 'node:crypto';
import { redirect } from 'next/navigation';
import { AuthError } from 'next-auth';
import {
  acceptInvitation,
  createInvitation,
  createOrgWithOwner,
  createResetToken,
  consumeResetToken,
  getUserByEmail,
  instanceHasNoUsers,
  setUserPassword,
} from '@radiona/db';
import { hashPassword } from '@radiona/shared/auth';
import {
  acceptInviteSchema,
  canAccess,
  forgotSchema,
  inviteSchema,
  loginSchema,
  resetSchema,
  signupSchema,
} from '@radiona/shared';
import { signIn, signOut } from '@/auth';
import { getActor } from '@/lib/session';
import type { ActionState } from '@/lib/action-state';

export type { ActionState };
import { sendEmail } from '@/lib/email';
import { rateLimitByIp } from '@/lib/rate-limit';

function baseUrl(): string {
  return process.env.APP_URL ?? process.env.PUBLIC_BASE_URL ?? 'http://localhost:3000';
}

function firstError(issues: { message: string }[]): string {
  return issues[0]?.message ?? 'Invalid input';
}

/** First-run: create the org + owner, then sign in. Disabled once any user exists. */
export async function signupAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  if (!(await instanceHasNoUsers())) {
    return { error: 'Signup is closed. Ask an admin for an invitation.' };
  }
  const parsed = signupSchema.safeParse({
    orgName: formData.get('orgName'),
    name: formData.get('name'),
    email: formData.get('email'),
    password: formData.get('password'),
  });
  if (!parsed.success) return { error: firstError(parsed.error.issues) };

  await createOrgWithOwner(parsed.data);
  await signIn('credentials', {
    email: parsed.data.email,
    password: parsed.data.password,
    redirectTo: '/',
  });
  return { ok: true };
}

/** Log in with credentials. */
export async function loginAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const limit = await rateLimitByIp('login', 10, 60_000);
  if (!limit.ok) return { error: 'Too many attempts. Please wait a minute and try again.' };

  const parsed = loginSchema.safeParse({
    email: formData.get('email'),
    password: formData.get('password'),
  });
  if (!parsed.success) return { error: firstError(parsed.error.issues) };

  try {
    await signIn('credentials', {
      email: parsed.data.email,
      password: parsed.data.password,
      redirectTo: '/',
    });
    return { ok: true };
  } catch (error) {
    if (error instanceof AuthError) return { error: 'Invalid email or password.' };
    throw error; // redirect signal
  }
}

export async function logoutAction(): Promise<void> {
  await signOut({ redirectTo: '/login' });
}

/** Send a password-reset link. Always reports success (no account enumeration). */
export async function forgotAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const limit = await rateLimitByIp('forgot', 5, 60_000);
  if (!limit.ok) return { ok: true, message: 'If that email exists, a reset link is on its way.' };

  const parsed = forgotSchema.safeParse({ email: formData.get('email') });
  if (!parsed.success) return { error: firstError(parsed.error.issues) };

  const user = await getUserByEmail(parsed.data.email);
  if (user) {
    const token = randomBytes(32).toString('hex');
    const expires = new Date(Date.now() + 60 * 60 * 1000); // 1 hour
    await createResetToken(parsed.data.email, token, expires);
    const link = `${baseUrl()}/reset/${token}`;
    await sendEmail({
      to: parsed.data.email,
      subject: 'Reset your radiona password',
      text: `Reset your password: ${link}`,
      html: `<p>Reset your password:</p><p><a href="${link}">${link}</a></p><p>This link expires in one hour.</p>`,
    });
  }
  return { ok: true, message: 'If that email exists, a reset link is on its way.' };
}

/** Set a new password from a reset token, then send the user to log in. */
export async function resetAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = resetSchema.safeParse({
    token: formData.get('token'),
    password: formData.get('password'),
  });
  if (!parsed.success) return { error: firstError(parsed.error.issues) };

  const email = await consumeResetToken(parsed.data.token);
  if (!email) return { error: 'This reset link is invalid or has expired.' };

  const user = await getUserByEmail(email);
  if (!user) return { error: 'This reset link is invalid or has expired.' };

  await setUserPassword(user.id, await hashPassword(parsed.data.password));
  redirect('/login?reset=1');
}

/** Accept an invitation: set name + password, then sign in. */
export async function acceptInviteAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const parsed = acceptInviteSchema.safeParse({
    token: formData.get('token'),
    name: formData.get('name'),
    password: formData.get('password'),
  });
  if (!parsed.success) return { error: firstError(parsed.error.issues) };

  const result = await acceptInvitation(parsed.data);
  if (!result.ok) {
    const reason =
      result.reason === 'expired'
        ? 'This invitation has expired.'
        : result.reason === 'accepted'
          ? 'This invitation has already been used.'
          : 'This invitation is invalid.';
    return { error: reason };
  }

  await signIn('credentials', {
    email: result.user.email,
    password: parsed.data.password,
    redirectTo: '/',
  });
  return { ok: true };
}

/**
 * Owner/admin invites a user. Org-level staff invites require org write
 * (owner/admin); the check runs server-side through canAccess.
 */
export async function createInviteAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await getActor();
  if (!actor) return { error: 'You must be signed in.' };

  const parsed = inviteSchema.safeParse({
    email: formData.get('email'),
    orgRole: formData.get('orgRole') || undefined,
    projectId: formData.get('projectId') || undefined,
    memberRole: formData.get('memberRole') || undefined,
  });
  if (!parsed.success) return { error: firstError(parsed.error.issues) };

  // For now this UI issues org-level staff invitations; project invites arrive
  // with the members UI in a later phase.
  if (!canAccess(actor, { type: 'org', orgId: actor.orgId }, 'write')) {
    return { error: 'You do not have permission to invite users.' };
  }

  const token = randomBytes(32).toString('hex');
  const expires = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days
  await createInvitation({
    orgId: actor.orgId,
    email: parsed.data.email,
    token,
    expiresAt: expires,
    invitedBy: actor.id,
    orgRole: parsed.data.orgRole ?? 'member',
  });

  const link = `${baseUrl()}/invite/${token}`;
  await sendEmail({
    to: parsed.data.email,
    subject: 'You have been invited to radiona',
    text: `You have been invited. Accept here: ${link}`,
    html: `<p>You have been invited to a radiona workspace.</p><p><a href="${link}">${link}</a></p>`,
  });

  return { ok: true, message: `Invitation sent to ${parsed.data.email}.` };
}
