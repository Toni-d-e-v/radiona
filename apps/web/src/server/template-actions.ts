'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import {
  createProjectFromStructure,
  createProjectFromTemplate,
  deleteTemplate,
  getClientById,
  getProjectOrg,
  getTemplateById,
  saveProjectAsTemplate,
} from '@radiona/db';
import {
  canAccess,
  createFromTemplateSchema,
  isStarterTemplateId,
  saveTemplateSchema,
} from '@radiona/shared';
import { getActor } from '@/lib/session';
import { starterStructure } from '@/lib/starter-templates';
import type { ActionState } from '@/lib/action-state';

export async function saveTemplateAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await getActor();
  if (!actor) return { error: 'Not signed in.' };
  if (!canAccess(actor, { type: 'org', orgId: actor.orgId }, 'write')) {
    return { error: 'Only owners and admins can save templates.' };
  }

  const parsed = saveTemplateSchema.safeParse({
    projectId: formData.get('projectId'),
    name: formData.get('name'),
    description: formData.get('description') ?? '',
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Invalid input' };

  const projectOrg = await getProjectOrg(parsed.data.projectId);
  if (projectOrg?.orgId !== actor.orgId) return { error: 'Project not found.' };

  await saveProjectAsTemplate({
    orgId: actor.orgId,
    projectId: parsed.data.projectId,
    name: parsed.data.name,
    description: parsed.data.description || undefined,
    createdBy: actor.id,
  });
  revalidatePath('/templates');
  return { ok: true, message: 'Template saved.' };
}

export async function createFromTemplateAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await getActor();
  if (!actor) return { error: 'Not signed in.' };
  if (!canAccess(actor, { type: 'client', orgId: actor.orgId }, 'write')) {
    return { error: 'Only owners and admins can create projects.' };
  }

  const parsed = createFromTemplateSchema.safeParse({
    clientId: formData.get('clientId'),
    templateId: formData.get('templateId'),
    name: formData.get('name'),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Invalid input' };

  const client = await getClientById(parsed.data.clientId);
  if (!client || client.orgId !== actor.orgId) return { error: 'Client not found.' };

  let projectId: string;
  if (isStarterTemplateId(parsed.data.templateId)) {
    // Built in: the same for every workspace, so there is no org to check.
    const structure = await starterStructure(parsed.data.templateId);
    if (!structure) return { error: 'Template not found.' };
    ({ projectId } = await createProjectFromStructure({
      clientId: client.id,
      name: parsed.data.name,
      createdBy: actor.id,
      structure,
    }));
  } else {
    const template = await getTemplateById(parsed.data.templateId);
    if (!template || template.orgId !== actor.orgId) return { error: 'Template not found.' };
    ({ projectId } = await createProjectFromTemplate({
      clientId: client.id,
      templateId: template.id,
      name: parsed.data.name,
      createdBy: actor.id,
    }));
  }
  revalidatePath(`/clients/${parsed.data.clientId}`);
  redirect(`/projects/${projectId}`);
}

export async function deleteTemplateAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await getActor();
  if (!actor) return { error: 'You’re signed out. Sign in and try again.' };
  if (!canAccess(actor, { type: 'org', orgId: actor.orgId }, 'write')) {
    return { error: 'Only owners and admins can delete templates.' };
  }
  const template = await getTemplateById(String(formData.get('templateId')));
  if (!template || template.orgId !== actor.orgId) return { error: 'Template not found.' };
  await deleteTemplate(template.id);
  revalidatePath('/templates');
  return { ok: true, message: 'Template deleted.' };
}
