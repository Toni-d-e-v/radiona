'use server';

import { randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import {
  createImage,
  deleteImage,
  getClientById,
  getImageById,
  getOrganizationById,
  getUserById,
  setClientLogo,
  updateOrganization,
  updateUserProfile,
  type ImagePurpose,
} from '@radiona/db';
import { canAccess, isUuid, type Actor } from '@radiona/shared';
import type { ActionState } from '@/lib/action-state';
import { MAX_LOGO_BYTES, sniffImage } from '@/lib/images';
import { getActor } from '@/lib/session';
import { getStorage } from '@/lib/storage';

const SIGNED_OUT = 'You’re signed out. Sign in and try again.';
const PURPOSES: ImagePurpose[] = ['org_logo', 'client_logo', 'avatar'];

type Target =
  | { purpose: 'org_logo'; current: string | null; set: (url: string | null) => Promise<void> }
  | { purpose: 'client_logo'; current: string | null; set: (url: string | null) => Promise<void> }
  | { purpose: 'avatar'; current: string | null; set: (url: string | null) => Promise<void> };

/** What the actor may change, or why not. Every branch checks access server-side. */
async function resolveTarget(
  actor: Actor,
  purpose: ImagePurpose,
  clientId: string,
): Promise<Target | string> {
  if (purpose === 'avatar') {
    const user = await getUserById(actor.id);
    return {
      purpose,
      current: user?.avatarUrl ?? null,
      set: (avatarUrl) => updateUserProfile(actor.id, { avatarUrl }),
    };
  }
  if (purpose === 'org_logo') {
    if (!canAccess(actor, { type: 'org', orgId: actor.orgId }, 'write')) {
      return 'Only owners and admins can change the logo.';
    }
    const org = await getOrganizationById(actor.orgId);
    return {
      purpose,
      current: org?.logoUrl ?? null,
      set: (logoUrl) => updateOrganization(actor.orgId, { logoUrl }),
    };
  }
  const client = await getClientById(clientId);
  if (!client || client.orgId !== actor.orgId) return 'Client not found.';
  if (!canAccess(actor, { type: 'client', orgId: actor.orgId }, 'write')) {
    return 'Only owners and admins can change a client’s logo.';
  }
  return {
    purpose,
    current: client.logoUrl,
    set: (logoUrl) => setClientLogo(client.id, logoUrl),
  };
}

/** Remove an image this app stored, once nothing points at it. */
async function discard(url: string | null): Promise<void> {
  const id = /^\/api\/images\/([0-9a-f-]{36})$/.exec(url ?? '')?.[1];
  if (!id || !isUuid(id)) return;
  const image = await getImageById(id);
  if (!image) return;
  await deleteImage(id);
  await getStorage()
    .delete(image.storageKey)
    .catch(() => undefined);
}

/** Upload (with a `file`) or remove (without one) a logo or avatar. */
export async function setImageAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await getActor();
  if (!actor) return { error: SIGNED_OUT };
  const purpose = PURPOSES.find((value) => value === formData.get('purpose'));
  if (!purpose) return { error: 'That image can’t be changed here.' };

  const target = await resolveTarget(actor, purpose, String(formData.get('clientId') ?? ''));
  if (typeof target === 'string') return { error: target };

  const file = formData.get('file');
  if (!(file instanceof File) || file.size === 0) {
    await target.set(null);
    await discard(target.current);
    revalidatePath('/', 'layout');
    return { ok: true, message: 'Image removed.' };
  }

  if (file.size > MAX_LOGO_BYTES) return { error: 'Images can be up to 2 MB.' };
  const data = Buffer.from(await file.arrayBuffer());
  const mimeType = sniffImage(data);
  if (!mimeType) return { error: 'Use a PNG, JPEG, GIF or WebP image.' };

  const storageKey = `images/${actor.orgId}/${purpose}/${randomUUID()}`;
  await getStorage().put(storageKey, data, mimeType);
  const image = await createImage({
    orgId: actor.orgId,
    purpose,
    storageKey,
    mimeType,
    sizeBytes: file.size,
    uploaderId: actor.id,
  });
  await target.set(`/api/images/${image.id}`);
  await discard(target.current);
  revalidatePath('/', 'layout');
  return { ok: true, message: purpose === 'avatar' ? 'Photo updated.' : 'Logo updated.' };
}
