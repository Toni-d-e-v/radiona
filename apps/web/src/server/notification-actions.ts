'use server';

import { revalidatePath } from 'next/cache';
import { markAllNotificationsRead, markNotificationRead } from '@radiona/db';
import { getActor } from '@/lib/session';
import type { ActionState } from '@/lib/action-state';

export type { ActionState };

export async function markReadAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await getActor();
  if (!actor) return { error: 'You’re signed out. Sign in and try again.' };
  await markNotificationRead(String(formData.get('id')), actor.id);
  revalidatePath('/notifications');
  return { ok: true };
}

export async function markAllReadAction(_prev: ActionState): Promise<ActionState> {
  const actor = await getActor();
  if (!actor) return { error: 'You’re signed out. Sign in and try again.' };
  await markAllNotificationsRead(actor.id);
  revalidatePath('/notifications');
  return { ok: true, message: 'All notifications marked as read.' };
}
