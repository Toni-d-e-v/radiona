'use server';

import { randomBytes } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { AuthError } from 'next-auth';
import {
  acceptInvitation,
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

import { sendEmail } from '@/lib/email';
import { issueInvitation } from '@/lib/invitations';
import { rateLimit, rateLimitByIp, resetRateLimit } from '@/lib/rate-limit';
import { DEMO_ENABLED, isDemoAccount } from '@/lib/demo';
import { appUrl } from '@/lib/urls';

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

  if (!(await createOrgWithOwner(parsed.data))) {
    return { error: 'Signup is closed. Ask an admin for an invitation.' };
  }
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

  // Per account as well: the IP comes from a header a client may control.
  const accountKey = `login-account:${parsed.data.email}`;
  // In the demo, a stranger typing wrong passwords must not lock everyone out of
  // the shared accounts; the per-IP limit above still applies.
  const sharedDemoAccount = DEMO_ENABLED && isDemoAccount(parsed.data.email);
  if (!sharedDemoAccount && !rateLimit(accountKey, 10, 5 * 60_000).ok) {
    return { error: 'Too many attempts for this account. Please wait a few minutes.' };
  }

  try {
    await signIn('credentials', {
      email: parsed.data.email,
      password: parsed.data.password,
      redirectTo: '/',
    });
    return { ok: true };
  } catch (error) {
    if (error instanceof AuthError) return { error: 'Invalid email or password.' };
    // Signed in: only failed attempts should count against the account, or a
    // person signing in on a few devices would lock themselves out.
    resetRateLimit(accountKey);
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

  const sent = { ok: true, message: 'If that email exists, a reset link is on its way.' };
  if (!rateLimit(`forgot-account:${parsed.data.email}`, 3, 15 * 60_000).ok) return sent;

  const user = await getUserByEmail(parsed.data.email);
  if (user) {
    const token = randomBytes(32).toString('hex');
    const expires = new Date(Date.now() + 60 * 60 * 1000); // 1 hour
    await createResetToken(parsed.data.email, token, expires);
    const link = `${appUrl()}/reset/${token}`;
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
  if (!(await rateLimitByIp('reset', 10, 60_000)).ok) {
    return { error: 'Too many attempts. Please wait a minute and try again.' };
  }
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
  if (!(await rateLimitByIp('accept-invite', 10, 60_000)).ok) {
    return { error: 'Too many attempts. Please wait a minute and try again.' };
  }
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
          : result.reason === 'wrong_password'
            ? 'You already have an account. Enter its current password to accept.'
            : result.reason === 'kind'
              ? 'This email already has a different kind of account here.'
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

  if (!canAccess(actor, { type: 'org', orgId: actor.orgId }, 'write')) {
    return { error: 'You do not have permission to invite users.' };
  }
  const parsed = inviteSchema.safeParse({
    email: formData.get('email'),
    orgRole: formData.get('orgRole') || undefined,
  });
  if (!parsed.success) return { error: firstError(parsed.error.issues) };

  if (await getUserByEmail(parsed.data.email)) {
    return { error: 'That person already has an account.' };
  }
  const message = await issueInvitation({
    orgId: actor.orgId,
    email: parsed.data.email,
    invitedBy: actor.id,
    orgRole: parsed.data.orgRole ?? 'member',
  });
  revalidatePath('/settings/members');
  return { ok: true, message };
}
