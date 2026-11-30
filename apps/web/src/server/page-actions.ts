'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import {
  archivePage,
  canUserAccessProject,
  recordActivity,
  restorePage,
  canUserAccessPage,
  createPage,
  deleteArchivedPage,
  getMembership,
  getPageAuthContext,
  getPageById,
  getUserById,
  reorderPage,
  updatePageMeta,
} from '@radiona/db';
import {
  canAccess,
  canSetPageVisibility,
  importPageSchema,
  isUuid,
  reorderPageSchema,
  type ReorderPageInput,
  type Visibility,
} from '@radiona/shared';
import { importDocument } from '@/lib/import-document';
import { getActor } from '@/lib/session';
import { notifyUser } from '@/lib/notify';
import { rateLimit } from '@/lib/rate-limit';
import { getStorage } from '@/lib/storage';
import type { ActionState } from '@/lib/action-state';

const VISIBILITIES: Visibility[] = ['private', 'internal', 'client', 'public'];

const SIGNED_OUT = 'You’re signed out. Sign in and try again.';

/** Create a page in a project; requires write access to the project. */
export async function createPageAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await getActor();
  if (!actor) return { error: SIGNED_OUT };

  const projectId = String(formData.get('projectId'));
  const parentId = formData.get('parentId') ? String(formData.get('parentId')) : null;

  if (!(await canUserAccessProject(actor.id, projectId, 'write'))) {
    return { error: 'You can’t add pages to this project.' };
  }
  if (parentId) {
    const parent = await getPageAuthContext(parentId);
    if (
      parent?.projectId !== projectId ||
      !(await canUserAccessPage(actor.id, parentId, 'write'))
    ) {
      return { error: 'You can’t add pages there.' };
    }
  }

  const page = await createPage({ projectId, parentId, createdBy: actor.id });
  await recordActivity({
    orgId: actor.orgId,
    projectId,
    actorId: actor.id,
    action: 'created',
    entityType: 'page',
    entityId: page.id,
  });
  revalidatePath(`/projects/${projectId}`);
  redirect(`/projects/${projectId}/pages/${page.id}`);
}

/** A new document built from an uploaded .md, .mdx or .txt file. */
export async function importPageAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await getActor();
  if (!actor) return { error: SIGNED_OUT };

  const file = formData.get('file');
  if (!(file instanceof File)) return { error: 'Choose a file to import.' };
  const parsed = importPageSchema.safeParse({
    projectId: formData.get('projectId'),
    fileName: file.name,
    size: file.size,
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Invalid input' };
  const { projectId, fileName } = parsed.data;
  if (!(await canUserAccessProject(actor.id, projectId, 'write'))) {
    return { error: 'You can’t add pages to this project.' };
  }
  const parentId = formData.get('parentId') ? String(formData.get('parentId')) : null;
  if (parentId) {
    const parent = await getPageAuthContext(parentId);
    if (
      parent?.projectId !== projectId ||
      !(await canUserAccessPage(actor.id, parentId, 'write'))
    ) {
      return { error: 'You can’t add pages there.' };
    }
  }

  const raw = await file.text();
  if (raw.includes('\u0000')) return { error: 'That file isn’t text.' };
  const doc = await importDocument(fileName, raw);
  const page = await createPage({
    projectId,
    parentId,
    createdBy: actor.id,
    title: doc.title,
    content: doc.content,
    contentText: doc.text,
  });
  await recordActivity({
    orgId: actor.orgId,
    projectId,
    actorId: actor.id,
    action: 'imported',
    entityType: 'page',
    entityId: page.id,
  });
  revalidatePath(`/projects/${projectId}`, 'layout');
  // Several files dropped at once: stay on the list rather than open the first.
  if (formData.get('stay')) return { ok: true, message: `Imported ${fileName}.` };
  redirect(`/projects/${projectId}/pages/${page.id}`);
}

async function logPage(pageId: string, action: string): Promise<void> {
  const [actor, ctx] = await Promise.all([getActor(), getPageAuthContext(pageId)]);
  if (!actor || !ctx) return;
  await recordActivity({
    orgId: ctx.orgId,
    projectId: ctx.projectId,
    actorId: actor.id,
    action,
    entityType: 'page',
    entityId: pageId,
  });
}

async function assertPageWrite(pageId: string): Promise<string | null> {
  const actor = await getActor();
  if (!actor) return SIGNED_OUT;
  if (!(await canUserAccessPage(actor.id, pageId, 'write'))) {
    return 'You don’t have permission to edit this page.';
  }
  return null;
}

export async function renamePageAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const pageId = String(formData.get('pageId'));
  const denied = await assertPageWrite(pageId);
  if (denied) return { error: denied };

  const title = String(formData.get('title') ?? '').trim();
  if (!title) return { error: 'Give the page a title.' };
  if (title.length > 200) return { error: 'Titles can be up to 200 characters.' };

  await updatePageMeta(pageId, { title });
  const ctx = await getPageAuthContext(pageId);
  if (ctx) revalidatePath(`/projects/${ctx.projectId}/pages/${pageId}`);
  return { ok: true };
}

export async function setVisibilityAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await getActor();
  if (!actor) return { error: SIGNED_OUT };
  const pageId = String(formData.get('pageId'));
  const raw = String(formData.get('visibility'));
  const visibility = VISIBILITIES.find((v) => v === raw);
  if (!visibility) return { error: 'That visibility isn’t valid.' };

  const ctx = await getPageAuthContext(pageId);
  if (!ctx || ctx.archived || ctx.orgId !== actor.orgId) {
    return { error: 'You don’t have permission to edit this page.' };
  }
  const { role: membership, grants } = await getMembership(ctx.projectId, actor.id);
  const resource = {
    type: 'page' as const,
    orgId: ctx.orgId,
    projectId: ctx.projectId,
    membership,
    grants,
    visibility: ctx.visibility,
    published: ctx.published,
    authorId: ctx.authorId,
  };
  if (!canSetPageVisibility(actor, resource, visibility)) {
    return {
      error:
        visibility === 'private' && canAccess(actor, resource, 'write')
          ? 'Only the person who created this page can make it private.'
          : (visibility === 'client' || visibility === 'public') &&
              canAccess(actor, resource, 'write')
            ? 'You can’t share documents with the client on this project. Ask a lead or an admin.'
            : 'You don’t have permission to edit this page.',
    };
  }

  await updatePageMeta(pageId, { visibility });
  revalidatePath(`/projects/${ctx.projectId}/pages/${pageId}`);
  revalidatePath(`/projects/${ctx.projectId}`);
  return { ok: true, message: `Visibility set to ${visibility}.` };
}

export async function archivePageAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await getActor();
  if (!actor) return { error: SIGNED_OUT };
  const pageId = String(formData.get('pageId'));
  // Archiving takes a document away from everyone: it needs the right to delete.
  if (!(await canUserAccessPage(actor.id, pageId, 'delete'))) {
    return { error: 'You can’t archive documents on this project.' };
  }

  const ctx = await getPageAuthContext(pageId);
  await archivePage(pageId);
  await logPage(pageId, 'archived');
  if (ctx) {
    revalidatePath(`/projects/${ctx.projectId}`);
    redirect(`/projects/${ctx.projectId}`);
  }
  return { ok: true, message: 'Page archived.' };
}

/**
 * Drag-and-drop move in the sidebar tree. Called directly (not through a form),
 * so it takes typed args — still validated, then authorized, then mutated.
 *
 * Write access is checked on the dragged page *and* on the destination parent,
 * so a page can never be filed under a branch the actor can't edit.
 */
export async function reorderPageAction(input: ReorderPageInput): Promise<ActionState> {
  const parsed = reorderPageSchema.safeParse(input);
  if (!parsed.success) return { error: 'Invalid move.' };

  const denied = await assertPageWrite(parsed.data.pageId);
  if (denied) return { error: denied };
  if (parsed.data.parentId) {
    const parentDenied = await assertPageWrite(parsed.data.parentId);
    if (parentDenied) return { error: parentDenied };
  }

  await reorderPage(parsed.data.pageId, parsed.data.parentId, parsed.data.beforeId);
  const ctx = await getPageAuthContext(parsed.data.pageId);
  if (ctx) revalidatePath(`/projects/${ctx.projectId}`);
  return { ok: true };
}

/** Bring an archived page back, with everything that was archived alongside it. */
export async function restorePageAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await getActor();
  if (!actor) return { error: SIGNED_OUT };
  const pageId = String(formData.get('pageId'));
  if (!(await canUserAccessPage(actor.id, pageId, 'write', { allowArchived: true }))) {
    return { error: 'You don’t have permission to restore this page.' };
  }
  await restorePage(pageId);
  await logPage(pageId, 'restored');
  const ctx = await getPageAuthContext(pageId);
  if (ctx) revalidatePath(`/projects/${ctx.projectId}`, 'layout');
  return { ok: true, message: 'Document restored.' };
}

/** Delete an archived document for good, with what is nested under it. */
export async function deletePageAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await getActor();
  if (!actor) return { error: SIGNED_OUT };
  const pageId = String(formData.get('pageId'));
  if (!(await canUserAccessPage(actor.id, pageId, 'delete', { allowArchived: true }))) {
    return { error: 'You don’t have permission to delete this document.' };
  }
  const ctx = await getPageAuthContext(pageId);
  const result = await deleteArchivedPage(pageId);
  if (!result) return { error: 'Only archived documents can be deleted. Archive it first.' };
  // The rows are gone; leftover files are only clutter, so a failure here is not the user's problem.
  const storage = getStorage();
  await Promise.all(result.storageKeys.map((key) => storage.delete(key).catch(() => undefined)));
  if (ctx) {
    await recordActivity({
      orgId: actor.orgId,
      projectId: ctx.projectId,
      actorId: actor.id,
      action: 'deleted',
      entityType: 'page',
      entityId: pageId,
    });
    revalidatePath(`/projects/${ctx.projectId}`, 'layout');
  }
  return { ok: true, message: 'Document deleted.' };
}

/**
 * Someone was @mentioned in a document: tell them. Only a writer can mention,
 * only someone who can read the document is told, and the same person hears
 * about the same document at most once in ten minutes.
 */
export async function notifyDocumentMentionAction(
  pageId: string,
  userId: string,
): Promise<ActionState> {
  const actor = await getActor();
  if (!actor) return { error: SIGNED_OUT };
  if (!isUuid(pageId) || !isUuid(userId) || userId === actor.id) return { ok: true };
  if (!(await canUserAccessPage(actor.id, pageId, 'write'))) {
    return { error: 'You can’t mention people in this document.' };
  }
  if (!(await canUserAccessPage(userId, pageId, 'read'))) {
    return { error: 'They can’t open this document, so they weren’t notified.' };
  }
  if (!rateLimit(`doc-mention:${actor.id}:${pageId}:${userId}`, 1, 10 * 60_000).ok) {
    return { ok: true };
  }
  const [page, author] = await Promise.all([getPageById(pageId), getUserById(actor.id)]);
  if (!page) return { ok: true };
  await notifyUser(userId, {
    type: 'mention',
    title: `${author?.name ?? 'Someone'} mentioned you in ${page.title}`,
    body: page.title,
    staffLink: `/projects/${page.projectId}/pages/${page.id}`,
    clientLink: `/portal/pages/${page.id}`,
  });
  return { ok: true };
}
