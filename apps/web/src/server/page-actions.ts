'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import {
  archivePage,
  canUserAccessPage,
  createPage,
  getMembershipRole,
  getPageAuthContext,
  getProjectById,
  movePage,
  reorderPage,
  updatePageMeta,
} from '@radiona/db';
import {
  canAccess,
  reorderPageSchema,
  type ReorderPageInput,
  type Visibility,
} from '@radiona/shared';
import { getActor } from '@/lib/session';
import type { ActionState } from '@/lib/action-state';

export type { ActionState };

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

  const project = await getProjectById(projectId);
  if (!project) return { error: 'Project not found.' };
  const membership = await getMembershipRole(projectId, actor.id);
  if (!canAccess(actor, { type: 'project', orgId: actor.orgId, membership }, 'write')) {
    return { error: 'You can’t add pages to this project.' };
  }

  const page = await createPage({ projectId, parentId, createdBy: actor.id });
  revalidatePath(`/projects/${projectId}`);
  redirect(`/projects/${projectId}/pages/${page.id}`);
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

  await updatePageMeta(pageId, { title });
  const ctx = await getPageAuthContext(pageId);
  if (ctx) revalidatePath(`/projects/${ctx.projectId}/pages/${pageId}`);
  return { ok: true };
}

export async function setVisibilityAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const pageId = String(formData.get('pageId'));
  const denied = await assertPageWrite(pageId);
  if (denied) return { error: denied };

  const raw = String(formData.get('visibility'));
  const visibility = VISIBILITIES.find((v) => v === raw);
  if (!visibility) return { error: 'That visibility isn’t valid.' };

  await updatePageMeta(pageId, { visibility });
  const ctx = await getPageAuthContext(pageId);
  if (ctx) {
    revalidatePath(`/projects/${ctx.projectId}/pages/${pageId}`);
    revalidatePath(`/projects/${ctx.projectId}`);
  }
  return { ok: true, message: `Visibility set to ${visibility}.` };
}

export async function archivePageAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const pageId = String(formData.get('pageId'));
  const denied = await assertPageWrite(pageId);
  if (denied) return { error: denied };

  const ctx = await getPageAuthContext(pageId);
  await archivePage(pageId);
  if (ctx) {
    revalidatePath(`/projects/${ctx.projectId}`);
    redirect(`/projects/${ctx.projectId}`);
  }
  return { ok: true, message: 'Page archived.' };
}

/** Reordering is high-frequency — succeeds quietly, still reports failures. */
export async function movePageAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const pageId = String(formData.get('pageId'));
  const denied = await assertPageWrite(pageId);
  if (denied) return { error: denied };

  const direction = String(formData.get('direction')) === 'up' ? 'up' : 'down';
  await movePage(pageId, direction);
  const ctx = await getPageAuthContext(pageId);
  if (ctx) revalidatePath(`/projects/${ctx.projectId}`);
  return { ok: true };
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
