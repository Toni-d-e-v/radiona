'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import {
  addProjectMember,
  archiveClient,
  createClient,
  createProject,
  getMembershipRole,
  getProjectById,
  otherLeadsExist,
  recordActivity,
  removeProjectMember,
} from '@radiona/db';
import { addMemberSchema, canAccess, clientSchema, projectSchema } from '@radiona/shared';
import { getActor } from '@/lib/session';
import type { ActionState } from '@/lib/action-state';

export type { ActionState };
import { isOwnerAdmin } from '@/lib/guards';

function firstError(issues: { message: string }[]): string {
  return issues[0]?.message ?? 'Invalid input';
}

export async function createClientAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await getActor();
  if (!actor) return { error: 'Not signed in.' };
  if (!canAccess(actor, { type: 'client', orgId: actor.orgId }, 'write')) {
    return { error: 'Only owners and admins can create clients.' };
  }

  const parsed = clientSchema.safeParse({
    name: formData.get('name'),
    contactName: formData.get('contactName') ?? '',
    contactEmail: formData.get('contactEmail') ?? '',
    notes: formData.get('notes') ?? '',
  });
  if (!parsed.success) return { error: firstError(parsed.error.issues) };

  const client = await createClient({ orgId: actor.orgId, ...parsed.data });
  revalidatePath('/clients');
  revalidatePath('/dashboard');
  redirect(`/clients/${client.id}`);
}

export async function archiveClientAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await getActor();
  if (!actor) return { error: 'You’re signed out. Sign in and try again.' };
  if (!canAccess(actor, { type: 'client', orgId: actor.orgId }, 'delete')) {
    return { error: 'Only owners and admins can archive a client.' };
  }
  await archiveClient(String(formData.get('clientId')));
  revalidatePath('/clients');
  redirect('/clients');
}

export async function createProjectAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await getActor();
  if (!actor) return { error: 'Not signed in.' };
  // Creating a project is a client-level action (owner/admin).
  if (!canAccess(actor, { type: 'client', orgId: actor.orgId }, 'write')) {
    return { error: 'Only owners and admins can create projects.' };
  }
  const clientId = String(formData.get('clientId'));

  const parsed = projectSchema.safeParse({
    name: formData.get('name'),
    description: formData.get('description') ?? '',
    status: formData.get('status') ?? 'active',
  });
  if (!parsed.success) return { error: firstError(parsed.error.issues) };

  const project = await createProject({
    clientId,
    name: parsed.data.name,
    description: parsed.data.description || undefined,
    status: parsed.data.status,
    createdBy: actor.id,
  });
  // The creator becomes the project lead.
  await addProjectMember(project.id, actor.id, 'lead');
  await recordActivity({
    orgId: actor.orgId,
    projectId: project.id,
    actorId: actor.id,
    action: 'created',
    entityType: 'project',
    entityId: project.id,
  });
  revalidatePath(`/clients/${clientId}`);
  revalidatePath('/dashboard');
  redirect(`/projects/${project.id}`);
}

/** Member management is restricted to owner/admin and project leads. */
async function canManageMembers(
  actor: NonNullable<Awaited<ReturnType<typeof getActor>>>,
  projectId: string,
): Promise<boolean> {
  if (isOwnerAdmin(actor)) return true;
  return (await getMembershipRole(projectId, actor.id)) === 'lead';
}

export async function addMemberAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await getActor();
  if (!actor) return { error: 'Not signed in.' };

  const parsed = addMemberSchema.safeParse({
    projectId: formData.get('projectId'),
    userId: formData.get('userId'),
    role: formData.get('role'),
  });
  if (!parsed.success) return { error: firstError(parsed.error.issues) };

  const project = await getProjectById(parsed.data.projectId);
  if (!project) return { error: 'Project not found.' };
  if (!(await canManageMembers(actor, parsed.data.projectId))) {
    return { error: 'You cannot manage members on this project.' };
  }

  await addProjectMember(parsed.data.projectId, parsed.data.userId, parsed.data.role);
  revalidatePath(`/projects/${parsed.data.projectId}/members`);
  return { ok: true, message: 'Member added.' };
}

export async function removeMemberAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await getActor();
  if (!actor) return { error: 'You’re signed out. Sign in and try again.' };

  const projectId = String(formData.get('projectId'));
  const userId = String(formData.get('userId'));
  if (!(await canManageMembers(actor, projectId))) {
    return { error: 'Only owners, admins, and project leads can remove members.' };
  }

  // Never orphan a project: refuse to remove the last lead.
  if (!(await otherLeadsExist(projectId, userId))) {
    const removingRole = await getMembershipRole(projectId, userId);
    if (removingRole === 'lead') {
      return { error: 'This is the only lead. Make someone else a lead first.' };
    }
  }

  await removeProjectMember(projectId, userId);
  revalidatePath(`/projects/${projectId}/members`);
  return { ok: true, message: 'Member removed.' };
}
