'use server';

import { revalidatePath } from 'next/cache';
import { AuthError } from 'next-auth';
import { getUserById, setUserPassword, updateUserProfile } from '@radiona/db';
import { changePasswordSchema, profileSchema } from '@radiona/shared';
import { hashPassword, verifyPassword } from '@radiona/shared/auth';
import { signIn } from '@/auth';
import type { ActionState } from '@/lib/action-state';
import { rateLimit } from '@/lib/rate-limit';
import { getActor } from '@/lib/session';
import { DEMO_ENABLED, isDemoAccount } from '@/lib/demo';

const SIGNED_OUT = 'You’re signed out. Sign in and try again.';

function firstError(issues: { message: string }[]): string {
  return issues[0]?.message ?? 'Invalid input';
}

/** Your own name and email preference. Touches nothing outside your account. */
export async function updateProfileAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await getActor();
  if (!actor) return { error: SIGNED_OUT };
  const parsed = profileSchema.safeParse({
    name: formData.get('name'),
    emailNotifications: formData.get('emailNotifications') === 'on',
  });
  if (!parsed.success) return { error: firstError(parsed.error.issues) };
  await updateUserProfile(actor.id, parsed.data);
  revalidatePath('/', 'layout');
  return { ok: true, message: 'Profile saved.' };
}

/**
 * Changes your password and signs every other session out. This one is signed in
 * again with the new password, so you stay where you are.
 */
export async function changePasswordAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await getActor();
  if (!actor) return { error: SIGNED_OUT };
  if (!rateLimit(`change-password:${actor.id}`, 5, 5 * 60_000).ok) {
    return { error: 'Too many attempts. Please wait a few minutes.' };
  }
  const parsed = changePasswordSchema.safeParse({
    current: formData.get('current') ?? '',
    next: formData.get('next') ?? '',
    confirm: formData.get('confirm') ?? '',
  });
  if (!parsed.success) return { error: firstError(parsed.error.issues) };

  const user = await getUserById(actor.id);
  // The demo's accounts are shared by everyone trying it; nobody may lock the others out.
  if (DEMO_ENABLED && user && isDemoAccount(user.email)) {
    return { error: 'The demo accounts keep their password, so everyone can sign in.' };
  }
  if (!user?.passwordHash || !(await verifyPassword(parsed.data.current, user.passwordHash))) {
    return { error: 'Your current password isn’t right.' };
  }
  await setUserPassword(user.id, await hashPassword(parsed.data.next));

  const back = actor.kind === 'client' ? '/portal/account' : '/settings/account';
  try {
    await signIn('credentials', {
      email: user.email,
      password: parsed.data.next,
      redirectTo: `${back}?password=changed`,
    });
  } catch (error) {
    if (error instanceof AuthError) return { error: 'Password changed. Sign in again.' };
    throw error; // the redirect
  }
  return { ok: true };
}
