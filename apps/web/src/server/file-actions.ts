'use server';

import { revalidatePath } from 'next/cache';
import {
  canUserAccessAttachment,
  canUserShareInProject,
  deleteAttachment,
  getAttachmentWithOrg,
  recordActivity,
  setAttachmentClientVisible,
} from '@radiona/db';
import type { ActionState } from '@/lib/action-state';
import { getActor } from '@/lib/session';
import { getStorage } from '@/lib/storage';

const SIGNED_OUT = 'You’re signed out. Sign in and try again.';

/** Share a file with the project's client guests, or stop sharing it. */
export async function setFileVisibilityAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await getActor();
  if (!actor) return { error: SIGNED_OUT };
  const id = String(formData.get('fileId'));
  if (!(await canUserAccessAttachment(actor.id, id, 'write'))) {
    return { error: 'You can’t change this file.' };
  }
  const visible = formData.get('clientVisible') === 'true';
  const file = await getAttachmentWithOrg(id);
  if (!file) return { error: 'That file no longer exists.' };
  if (!(await canUserShareInProject(actor.id, file.projectId))) {
    return { error: 'You can’t change what the client sees on this project.' };
  }
  await setAttachmentClientVisible(id, visible);
  revalidatePath(`/projects/${file.projectId}/files`);
  return { ok: true, message: visible ? 'Shared with the client.' : 'Hidden from the client.' };
}

export async function deleteFileAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await getActor();
  if (!actor) return { error: SIGNED_OUT };
  const id = String(formData.get('fileId'));
  if (!(await canUserAccessAttachment(actor.id, id, 'delete'))) {
    return { error: 'You can’t delete this file.' };
  }
  const file = await getAttachmentWithOrg(id);
  if (!file) return { error: 'That file no longer exists.' };
  await deleteAttachment(id);
  await recordActivity({
    orgId: file.orgId,
    projectId: file.projectId,
    actorId: actor.id,
    action: 'deleted',
    entityType: 'file',
  });
  try {
    await getStorage().delete(file.storageKey);
  } catch (error) {
    // The record is gone, so the file is unreachable; a leftover blob is only disk space.
    console.error(`[files] could not delete blob ${file.storageKey}:`, error);
  }
  revalidatePath(`/projects/${file.projectId}/files`);
  return { ok: true, message: 'File deleted.' };
}
