'use server';

import { randomBytes } from 'node:crypto';
import { cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';
import {
  canUserAccessPage,
  canUserShareInProject,
  getPageAuthContext,
  getPublicPageBySlug,
  publishPage,
  recordActivity,
  unpublishPage,
} from '@radiona/db';
import { hashPassword, verifyPassword } from '@radiona/shared/auth';
import { publicUnlockSchema, publishSchema } from '@radiona/shared';
import { getActor } from '@/lib/session';
import type { ActionState } from '@/lib/action-state';

import { isExpired, unlockCookieName, unlockCookieValue } from '@/lib/public-page';
import { rateLimit, rateLimitByIp } from '@/lib/rate-limit';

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
    removePassword: formData.get('removePassword') === 'on',
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Invalid input' };

  if (!(await canUserAccessPage(actor.id, parsed.data.pageId, 'write'))) {
    return { error: 'You cannot publish this page.' };
  }
  // Publishing shows the page to the world.
  const publishCtx = await getPageAuthContext(parsed.data.pageId);
  if (!publishCtx || !(await canUserShareInProject(actor.id, publishCtx.projectId))) {
    return { error: 'You can’t publish documents on this project. Ask a lead or an admin.' };
  }

  // undefined keeps the current password — an untouched field must never unlock a page.
  const passwordHash = parsed.data.password
    ? await hashPassword(parsed.data.password)
    : parsed.data.removePassword
      ? null
      : undefined;
  const expiresAt =
    parsed.data.expiresAt && parsed.data.expiresAt.length > 0
      ? new Date(`${parsed.data.expiresAt}T23:59:59Z`)
      : null;
  if (expiresAt && expiresAt.getTime() < Date.now()) {
    return { error: 'The expiry date is in the past.' };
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
  const parsed = publicUnlockSchema.safeParse({
    slug: formData.get('slug'),
    password: formData.get('password'),
  });
  if (!parsed.success) return { error: 'Enter the password.' };
  const { slug, password } = parsed.data;

  const perIp = await rateLimitByIp('public-unlock', 10, 60_000);
  const perPage = rateLimit(`public-unlock-page:${slug}`, 60, 60_000);
  if (!perIp.ok || !perPage.ok) return { error: 'Too many attempts. Please wait a minute.' };

  const page = await getPublicPageBySlug(slug);
  if (!page || !page.published || page.visibility !== 'public' || isExpired(page)) {
    return { error: 'This page is not available.' };
  }
  if (!page.publicPasswordHash) return { ok: true }; // no password required

  const ok = await verifyPassword(password, page.publicPasswordHash);
  if (!ok) return { error: 'Incorrect password.' };

  const jar = await cookies();
  jar.set(unlockCookieName(slug), unlockCookieValue(slug, page.publicPasswordHash), {
    httpOnly: true,
    secure: (process.env.APP_URL ?? '').startsWith('https://'),
    sameSite: 'lax',
    path: `/p/${slug}`,
    maxAge: 60 * 60 * 8,
  });
  return { ok: true };
}
