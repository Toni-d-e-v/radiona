'use server';

import { revalidatePath } from 'next/cache';
import {
  addClientMember,
  getClientById,
  getUserById,
  isClientMember,
  projectsOnlyLedBy,
  removeClientMember,
} from '@radiona/db';
import { canAccess, clientMemberSchema } from '@radiona/shared';
import type { ActionState } from '@/lib/action-state';
import { notifyUser } from '@/lib/notify';
import { getActor } from '@/lib/session';

/**
 * Assigning team members to a whole client: every project of it now and every
 * project made later. Owners and admins only, as with creating clients and
 * projects. Per-project membership (the Team tab) keeps working alongside.
 */

const SIGNED_OUT = 'You’re signed out. Sign in and try again.';

async function managedClient(clientId: string) {
  const actor = await getActor();
  if (!actor) return { ok: false as const, error: SIGNED_OUT };
  if (!canAccess(actor, { type: 'client', orgId: actor.orgId }, 'write')) {
    return { ok: false as const, error: 'Only owners and admins assign people to clients.' };
  }
  const client = await getClientById(clientId);
  if (!client || client.orgId !== actor.orgId) {
    return { ok: false as const, error: 'Client not found.' };
  }
  return { ok: true as const, actor, client };
}

export async function addClientMemberAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const parsed = clientMemberSchema.safeParse({
    clientId: formData.get('clientId'),
    userId: formData.get('userId'),
    role: formData.get('role') ?? 'member',
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Invalid input' };
  const found = await managedClient(parsed.data.clientId);
  if (!found.ok) return { error: found.error };
  const { actor, client } = found;

  const user = await getUserById(parsed.data.userId);
  // Clients reach projects through portal invitations, never through this.
  if (!user || user.orgId !== actor.orgId || user.kind !== 'staff') {
    return { error: 'Choose someone from your team.' };
  }
  await addClientMember({
    clientId: client.id,
    userId: user.id,
    role: parsed.data.role,
    createdBy: actor.id,
  });
  if (user.id !== actor.id) {
    await notifyUser(user.id, {
      type: 'invite',
      title: `You were added to ${client.name}`,
      body: 'You can now open all of its projects.',
      staffLink: `/clients/${client.id}`,
    }).catch(() => undefined);
  }
  revalidatePath(`/clients/${client.id}`);
  revalidatePath('/', 'layout');
  return { ok: true, message: `${user.name} now works on everything for ${client.name}.` };
}

export async function removeClientMemberAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const found = await managedClient(String(formData.get('clientId')));
  if (!found.ok) return { error: found.error };
  const { client } = found;
  const userId = String(formData.get('userId'));
  if (!(await isClientMember(client.id, userId))) {
    return { error: 'That person isn’t assigned to this client.' };
  }
  const orphaned = await projectsOnlyLedBy(client.id, userId);
  if (orphaned.length > 0) {
    return {
      error: `They’re the only lead on ${orphaned.join(', ')}. Make someone else a lead there first.`,
    };
  }
  await removeClientMember(client.id, userId);
  revalidatePath(`/clients/${client.id}`);
  revalidatePath('/', 'layout');
  return { ok: true, message: `Removed from ${client.name} and its projects.` };
}
