'use server';

import { revalidatePath } from 'next/cache';
import { markAllNotificationsRead, markNotificationRead } from '@radiona/db';
import { isUuid } from '@radiona/shared';
import { getActor } from '@/lib/session';
import type { ActionState } from '@/lib/action-state';

export async function markReadAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await getActor();
  if (!actor) return { error: 'You’re signed out. Sign in and try again.' };
  const id = String(formData.get('id'));
  if (!isUuid(id)) return { error: 'That notification no longer exists.' };
  await markNotificationRead(id, actor.id);
  // The unread count lives in the app shell's layout.
  revalidatePath('/', 'layout');
  revalidatePath('/portal', 'layout');
  return { ok: true };
}

export async function markAllReadAction(_prev: ActionState): Promise<ActionState> {
  const actor = await getActor();
  if (!actor) return { error: 'You’re signed out. Sign in and try again.' };
  await markAllNotificationsRead(actor.id);
  revalidatePath('/notifications');
  revalidatePath('/portal', 'layout');
  return { ok: true, message: 'All notifications marked as read.' };
}
