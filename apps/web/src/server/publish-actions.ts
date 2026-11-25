'use server';

import { randomBytes } from 'node:crypto';
import { cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';
import {
  canUserAccessPage,
  getPageAuthContext,
  getPublicPageBySlug,
  publishPage,
  recordActivity,
  unpublishPage,
} from '@radiona/db';
import { hashPassword, verifyPassword } from '@radiona/shared/auth';
import { publishSchema } from '@radiona/shared';
import { getActor } from '@/lib/session';
import type { ActionState } from '@/lib/action-state';

export type { ActionState };
import { isExpired, unlockCookieName, unlockCookieValue } from '@/lib/public-page';
import { rateLimitByIp } from '@/lib/rate-limit';

/** Publish a page publicly (owner/admin or staff writer). */
export async function publishPageAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await getActor();
  if (!actor) return { error: 'Not signed in.' };

  const parsed = publishSchema.safeParse({
    pageId: formData.get('pageId'),
    password: formData.get('password') ?? '',
    expiresAt: formData.get('expiresAt') ?? '',
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Invalid input' };

  if (!(await canUserAccessPage(actor.id, parsed.data.pageId, 'write'))) {
    return { error: 'You cannot publish this page.' };
  }

  const passwordHash =
    parsed.data.password && parsed.data.password.length > 0
      ? await hashPassword(parsed.data.password)
      : null;
  const expiresAt =
    parsed.data.expiresAt && parsed.data.expiresAt.length > 0
      ? new Date(`${parsed.data.expiresAt}T23:59:59Z`)
      : null;
  if (expiresAt && Number.isNaN(expiresAt.getTime())) {
    return { error: 'Invalid expiry date.' };
  }

  const slug = await publishPage(parsed.data.pageId, randomBytes(4).toString('hex'), {
    passwordHash,
    expiresAt,
  });
  if (!slug) return { error: 'Page not found.' };

  const ctx = await getPageAuthContext(parsed.data.pageId);
  if (ctx) {
    await recordActivity({
      orgId: actor.orgId,
      projectId: ctx.projectId,
      actorId: actor.id,
      action: 'published',
      entityType: 'page',
      entityId: parsed.data.pageId,
    });
    revalidatePath(`/projects/${ctx.projectId}/pages/${parsed.data.pageId}`);
  }
  return { ok: true, message: 'Published.' };
}

export async function unpublishPageAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await getActor();
  if (!actor) return { error: 'You’re signed out. Sign in and try again.' };

  const pageId = String(formData.get('pageId'));
  if (!(await canUserAccessPage(actor.id, pageId, 'write'))) {
    return { error: 'You don’t have permission to unpublish this page.' };
  }

  await unpublishPage(pageId);
  const ctx = await getPageAuthContext(pageId);
  if (ctx) {
    revalidatePath(`/projects/${ctx.projectId}/pages/${pageId}`);
    revalidatePath(`/projects/${ctx.projectId}`);
  }
  return { ok: true, message: 'Page unpublished. The public link no longer works.' };
}

/** Validate a public page password and set the unlock cookie. */
export async function unlockPublicAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const limit = await rateLimitByIp('public-unlock', 10, 60_000);
  if (!limit.ok) return { error: 'Too many attempts. Please wait a minute.' };

  const slug = String(formData.get('slug'));
  const password = String(formData.get('password') ?? '');

  const page = await getPublicPageBySlug(slug);
  if (!page || !page.published || page.visibility !== 'public' || isExpired(page)) {
    return { error: 'This page is not available.' };
  }
  if (!page.publicPasswordHash) return { ok: true }; // no password required

  const ok = await verifyPassword(password, page.publicPasswordHash);
  if (!ok) return { error: 'Incorrect password.' };

  const jar = await cookies();
  jar.set(unlockCookieName(slug), unlockCookieValue(slug), {
    httpOnly: true,
    sameSite: 'lax',
    path: `/p/${slug}`,
    maxAge: 60 * 60 * 8,
  });
  return { ok: true };
}
