'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import {
  addProjectMember,
  canUserAccessMembers,
  canUserAccessProject,
  createClient,
  createProject,
  deleteInvitation,
  getClientById,
  getInvitationById,
  getMembership,
  getMembershipRole,
  setMemberGrants,
  deleteProject,
  getProjectById,
  getUserByEmail,
  getUserById,
  listProjectsForClient,
  otherLeadsExist,
  recordActivity,
  removeProjectMember,
  setClientArchived,
  updateClient,
  setMemberTitle,
  updateProject,
} from '@radiona/db';
import {
  addMemberSchema,
  canAccess,
  type Actor,
  clientInviteSchema,
  clientSchema,
  memberGrantsSchema,
  memberTitleSchema,
  moneyInputSchema,
  projectInviteSchema,
  projectSchema,
} from '@radiona/shared';
import type { ActionState } from '@/lib/action-state';
import { issueClientInvitation, issueInvitation } from '@/lib/invitations';
import { notifyUser } from '@/lib/notify';
import { getActor } from '@/lib/session';
import { getStorage } from '@/lib/storage';

const SIGNED_OUT = 'You’re signed out. Sign in and try again.';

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
    description: formData.get('description') ?? '',
    contactPhone: formData.get('contactPhone') ?? '',
    website: formData.get('website') ?? '',
    address: formData.get('address') ?? '',
    taxId: formData.get('taxId') ?? '',
  });
  if (!parsed.success) return { error: firstError(parsed.error.issues) };

  const client = await createClient({ orgId: actor.orgId, ...parsed.data });
  revalidatePath('/clients');
  revalidatePath('/dashboard');
  redirect(`/clients/${client.id}`);
}

async function ownedClient(orgId: string, clientId: string) {
  const client = await getClientById(clientId);
  return client?.orgId === orgId ? client : null;
}

export async function updateClientAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await getActor();
  if (!actor) return { error: SIGNED_OUT };
  if (!canAccess(actor, { type: 'client', orgId: actor.orgId }, 'write')) {
    return { error: 'Only owners and admins can edit clients.' };
  }
  const client = await ownedClient(actor.orgId, String(formData.get('clientId')));
  if (!client) return { error: 'Client not found.' };

  const parsed = clientSchema.safeParse({
    name: formData.get('name'),
    contactName: formData.get('contactName') ?? '',
    contactEmail: formData.get('contactEmail') ?? '',
    notes: formData.get('notes') ?? '',
    description: formData.get('description') ?? '',
    contactPhone: formData.get('contactPhone') ?? '',
    website: formData.get('website') ?? '',
    address: formData.get('address') ?? '',
    taxId: formData.get('taxId') ?? '',
  });
  if (!parsed.success) return { error: firstError(parsed.error.issues) };

  await updateClient(client.id, parsed.data);
  revalidatePath('/clients', 'layout');
  return { ok: true, message: 'Client saved.' };
}

export async function archiveClientAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await getActor();
  if (!actor) return { error: SIGNED_OUT };
  if (!canAccess(actor, { type: 'client', orgId: actor.orgId }, 'delete')) {
    return { error: 'Only owners and admins can archive a client.' };
  }
  const client = await ownedClient(actor.orgId, String(formData.get('clientId')));
  if (!client) return { error: 'Client not found.' };
  const archive = formData.get('archived') !== 'false';
  await setClientArchived(client.id, archive);
  revalidatePath('/clients');
  if (archive) redirect('/clients');
  return { ok: true, message: `${client.name} restored.` };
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
  if (!(await ownedClient(actor.orgId, clientId))) return { error: 'Client not found.' };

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

export async function updateProjectAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await getActor();
  if (!actor) return { error: SIGNED_OUT };
  const projectId = String(formData.get('projectId'));
  if (!(await canUserAccessProject(actor.id, projectId, 'write'))) {
    return { error: 'You can’t edit this project.' };
  }
  const parsed = projectSchema.safeParse({
    name: formData.get('name'),
    description: formData.get('description') ?? '',
    status: formData.get('status'),
  });
  if (!parsed.success) return { error: firstError(parsed.error.issues) };

  // Only people who handle money may set the price; others leave it untouched.
  let rateCents: number | null | undefined;
  if (formData.has('rate') && canAccess(actor, { type: 'billing', orgId: actor.orgId }, 'write')) {
    const rate = moneyInputSchema.safeParse(formData.get('rate'));
    if (!rate.success) return { error: firstError(rate.error.issues) };
    rateCents = rate.data;
  }

  await updateProject(projectId, {
    name: parsed.data.name,
    description: parsed.data.description || null,
    status: parsed.data.status,
    rateCents,
  });
  await recordActivity({
    orgId: actor.orgId,
    projectId,
    actorId: actor.id,
    action: 'updated',
    entityType: 'project',
    entityId: projectId,
  });
  revalidatePath(`/projects/${projectId}`, 'layout');
  return { ok: true, message: 'Project saved.' };
}

/** Permanently remove a project and its documents, tasks, files and time. */
export async function deleteProjectAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await getActor();
  if (!actor) return { error: SIGNED_OUT };
  const projectId = String(formData.get('projectId'));
  if (!(await canUserAccessProject(actor.id, projectId, 'delete'))) {
    return { error: 'Only owners and admins can delete a project.' };
  }
  const project = await getProjectById(projectId);
  if (!project) return { error: 'Project not found.' };

  const result = await deleteProject(project.id);
  if (!result) return { error: 'Project not found.' };
  // The rows are gone; the files are only clutter now, so a failure here is not the user's problem.
  const storage = getStorage();
  await Promise.all(result.storageKeys.map((key) => storage.delete(key).catch(() => undefined)));
  await recordActivity({
    orgId: actor.orgId,
    actorId: actor.id,
    action: `deleted project “${project.name}”`,
    entityType: 'client',
    entityId: project.clientId,
  });
  revalidatePath('/', 'layout');
  redirect(`/clients/${project.clientId}`);
}

/** True when changing this person would leave the project without a lead. */
async function isOnlyLead(projectId: string, userId: string): Promise<boolean> {
  return (
    (await getMembershipRole(projectId, userId)) === 'lead' &&
    !(await otherLeadsExist(projectId, userId))
  );
}

/**
 * Owners, admins and the project's leads run the team. A member who was only
 * allowed to invite people may add someone new, never as a lead, and may not
 * change or remove anyone already there.
 */
async function managesTeam(actor: Actor, projectId: string): Promise<boolean> {
  if (canAccess(actor, { type: 'org', orgId: actor.orgId }, 'write')) return true;
  return (await getMembershipRole(projectId, actor.id)) === 'lead';
}

/** Add someone, or change the role they already have. */
export async function addMemberAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await getActor();
  if (!actor) return { error: SIGNED_OUT };

  const parsed = addMemberSchema.safeParse({
    projectId: formData.get('projectId'),
    userId: formData.get('userId'),
    role: formData.get('role'),
  });
  if (!parsed.success) return { error: firstError(parsed.error.issues) };
  const { projectId, userId, role } = parsed.data;

  if (!(await canUserAccessMembers(actor.id, projectId, 'write'))) {
    return { error: 'You cannot manage members on this project.' };
  }
  const user = await getUserById(userId);
  if (!user || user.orgId !== actor.orgId) return { error: 'Person not found.' };
  // Roles follow the kind of account, in both directions.
  if ((user.kind === 'client') !== (role === 'client_guest')) {
    return {
      error:
        user.kind === 'client'
          ? 'A client can only join a project as a client guest.'
          : 'A teammate can’t be a client guest.',
    };
  }
  if (role !== 'lead' && (await isOnlyLead(projectId, userId))) {
    return { error: 'This is the only lead. Make someone else a lead first.' };
  }

  const existed = (await getMembershipRole(projectId, userId)) !== null;
  if (!(await managesTeam(actor, projectId)) && (existed || role === 'lead')) {
    return { error: 'Only owners, admins and the project’s leads can change roles.' };
  }
  await addProjectMember(projectId, userId, role);
  if (!existed) {
    await recordActivity({
      orgId: actor.orgId,
      projectId,
      actorId: actor.id,
      action: 'added',
      entityType: 'member',
      entityId: userId,
    });
    if (userId !== actor.id) await notifyAdded(projectId, userId);
  }
  revalidatePath(`/projects/${projectId}/members`);
  return { ok: true, message: existed ? 'Role changed.' : 'Member added.' };
}

async function notifyAdded(projectId: string, userId: string): Promise<void> {
  const project = await getProjectById(projectId);
  await notifyUser(userId, {
    type: 'invite',
    title: `You were added to ${project?.name ?? 'a project'}`,
    staffLink: `/projects/${projectId}`,
    clientLink: `/portal/projects/${projectId}`,
  });
}

/** Invite by email to one project — the only way a client gets an account. */
export async function inviteToProjectAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await getActor();
  if (!actor) return { error: SIGNED_OUT };
  const parsed = projectInviteSchema.safeParse({
    projectId: formData.get('projectId'),
    email: formData.get('email'),
    memberRole: formData.get('memberRole'),
  });
  if (!parsed.success) return { error: firstError(parsed.error.issues) };
  const { projectId, email, memberRole } = parsed.data;
  if (!(await canUserAccessMembers(actor.id, projectId, 'write'))) {
    return { error: 'You cannot manage members on this project.' };
  }
  if (memberRole === 'lead' && !(await managesTeam(actor, projectId))) {
    return { error: 'Only owners, admins and the project’s leads can add a lead.' };
  }

  const existing = await getUserByEmail(email);
  if (existing) {
    const form = new FormData();
    form.set('projectId', projectId);
    form.set('userId', existing.id);
    form.set('role', memberRole);
    if ((await getMembershipRole(projectId, existing.id)) !== null) {
      return { error: 'That person is already on this project.' };
    }
    return addMemberAction({}, form);
  }

  const message = await issueInvitation({
    orgId: actor.orgId,
    email,
    invitedBy: actor.id,
    projectId,
    memberRole,
  });
  revalidatePath(`/projects/${projectId}/members`);
  return { ok: true, message };
}

/** What someone does on the project ("Designer"). Display only; access comes from the role. */
export async function setMemberTitleAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await getActor();
  if (!actor) return { error: SIGNED_OUT };
  const parsed = memberTitleSchema.safeParse({
    projectId: formData.get('projectId'),
    userId: formData.get('userId'),
    title: formData.get('title') ?? '',
  });
  if (!parsed.success) return { error: firstError(parsed.error.issues) };
  const { projectId, userId, title } = parsed.data;
  if (
    !(await canUserAccessMembers(actor.id, projectId, 'write')) ||
    !(await managesTeam(actor, projectId))
  ) {
    return { error: 'You cannot manage members on this project.' };
  }
  if ((await getMembershipRole(projectId, userId)) === null) {
    return { error: 'That person isn’t on this project.' };
  }
  await setMemberTitle(projectId, userId, title || null);
  revalidatePath(`/projects/${projectId}`, 'layout');
  return { ok: true, message: title ? `Role set to ${title}.` : 'Role cleared.' };
}

/**
 * What a member may do on a project. Only owners, admins and the project's leads
 * decide this; a member allowed to invite people may not hand out grants.
 */
export async function setMemberGrantsAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await getActor();
  if (!actor) return { error: SIGNED_OUT };
  const parsed = memberGrantsSchema.safeParse({
    projectId: formData.get('projectId'),
    userId: formData.get('userId'),
    edit: formData.get('edit') === 'on',
    share: formData.get('share') === 'on',
    delete: formData.get('delete') === 'on',
    seeTime: formData.get('seeTime') === 'on',
    invite: formData.get('invite') === 'on',
  });
  if (!parsed.success) return { error: firstError(parsed.error.issues) };
  const { projectId, userId, ...grants } = parsed.data;

  if (
    !(await canUserAccessMembers(actor.id, projectId, 'write')) ||
    !(await managesTeam(actor, projectId))
  ) {
    return { error: 'Only owners, admins and the project’s leads can change permissions.' };
  }
  const target = await getMembership(projectId, userId);
  if (target.role !== 'member') {
    return { error: 'Permissions apply to members. Leads and admins can always do everything.' };
  }
  await setMemberGrants(projectId, userId, grants);
  await recordActivity({
    orgId: actor.orgId,
    projectId,
    actorId: actor.id,
    action: 'changed permissions of',
    entityType: 'member',
    entityId: userId,
  });
  revalidatePath(`/projects/${projectId}`, 'layout');
  return { ok: true, message: 'Permissions saved.' };
}

/**
 * Give someone at the client portal access to some of the client's projects.
 * Existing portal users are added at once; new ones get one email for all of them.
 */
export async function inviteClientAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await getActor();
  if (!actor) return { error: SIGNED_OUT };
  const parsed = clientInviteSchema.safeParse({
    clientId: formData.get('clientId'),
    email: formData.get('email'),
    projectIds: formData.getAll('projectIds').map(String),
  });
  if (!parsed.success) return { error: firstError(parsed.error.issues) };
  const { clientId, email } = parsed.data;
  const projectIds = [...new Set(parsed.data.projectIds)];

  const client = await ownedClient(actor.orgId, clientId);
  if (!client) return { error: 'Client not found.' };
  // Every project must be this client's, and the actor must manage its members.
  const own = new Set((await listProjectsForClient(client.id)).map((project) => project.id));
  for (const projectId of projectIds) {
    if (!own.has(projectId) || !(await canUserAccessMembers(actor.id, projectId, 'write'))) {
      return { error: 'You can’t invite people to one of those projects.' };
    }
  }

  const existing = await getUserByEmail(email);
  if (existing) {
    if (existing.orgId !== actor.orgId || existing.kind !== 'client') {
      return { error: 'That email belongs to someone on your team, not a client.' };
    }
    for (const projectId of projectIds) {
      if ((await getMembershipRole(projectId, existing.id)) === null) {
        await addProjectMember(projectId, existing.id, 'client_guest');
      }
    }
    revalidatePath(`/clients/${client.id}`);
    return {
      ok: true,
      message: `${existing.name} can now see ${projectIds.length === 1 ? 'that project' : 'those projects'}.`,
    };
  }

  const message = await issueClientInvitation({
    orgId: actor.orgId,
    email,
    invitedBy: actor.id,
    projectIds,
    clientName: client.name,
  });
  revalidatePath(`/clients/${client.id}`);
  return { ok: true, message };
}

export async function revokeInvitationAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await getActor();
  if (!actor) return { error: SIGNED_OUT };
  const invitation = await getInvitationById(String(formData.get('invitationId')));
  if (!invitation || invitation.orgId !== actor.orgId) {
    return { error: 'That invitation no longer exists.' };
  }
  const allowed =
    canAccess(actor, { type: 'org', orgId: actor.orgId }, 'write') ||
    (invitation.projectId !== null &&
      (await canUserAccessMembers(actor.id, invitation.projectId, 'write')));
  if (!allowed) return { error: 'You can’t revoke this invitation.' };

  await deleteInvitation(invitation.id);
  revalidatePath('/settings/members');
  if (invitation.projectId) revalidatePath(`/projects/${invitation.projectId}/members`);
  return { ok: true, message: 'Invitation revoked.' };
}

export async function removeMemberAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await getActor();
  if (!actor) return { error: SIGNED_OUT };

  const projectId = String(formData.get('projectId'));
  const userId = String(formData.get('userId'));
  if (
    !(await canUserAccessMembers(actor.id, projectId, 'write')) ||
    !(await managesTeam(actor, projectId))
  ) {
    return { error: 'Only owners, admins, and project leads can remove members.' };
  }
  if ((await getMembershipRole(projectId, userId)) === null) {
    return { error: 'That person isn’t on this project.' };
  }
  if (await isOnlyLead(projectId, userId)) {
    return { error: 'This is the only lead. Make someone else a lead first.' };
  }

  await removeProjectMember(projectId, userId);
  revalidatePath(`/projects/${projectId}/members`);
  return { ok: true, message: 'Member removed.' };
}
