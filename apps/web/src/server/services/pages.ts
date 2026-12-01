import 'server-only';
import {
  canUserAccessPage,
  createPage,
  getPageAuthContext,
  getPageById,
  listPagesForProject,
  recordActivity,
  updatePageMeta,
} from '@radiona/db';
import {
  apiCreatePageSchema,
  apiUpdatePageSchema,
  canAccess,
  canSetPageVisibility,
  type Actor,
  type Visibility,
} from '@radiona/shared';
import { ApiError } from '@/lib/api-auth';
import {
  PageWriteError,
  blocksToMarkdown,
  markdownToDocument,
  replacePageMarkdown,
} from '@/lib/page-content';
import { projectFor } from './access';
import { parseInput } from './parse';

/** Documents for API callers, as markdown. Same visibility ladder as the UI. */

export interface ApiPageSummary {
  id: string;
  parentId: string | null;
  title: string;
  visibility: Visibility;
  updatedAt: string;
}

export interface ApiPage extends ApiPageSummary {
  projectId: string;
  markdown: string;
}

export async function listPages(actor: Actor, projectId: string): Promise<ApiPageSummary[]> {
  const { orgId, membership, grants } = await projectFor(actor, projectId);
  const all = await listPagesForProject(projectId);
  return all
    .filter((page) =>
      canAccess(
        actor,
        {
          type: 'page',
          orgId,
          projectId,
          membership,
          grants,
          visibility: page.visibility,
          published: page.published,
          authorId: page.authorId,
        },
        'read',
      ),
    )
    .map((page) => ({
      id: page.id,
      parentId: page.parentId,
      title: page.title,
      visibility: page.visibility,
      updatedAt: page.updatedAt.toISOString(),
    }));
}

async function readablePage(actor: Actor, pageId: string, action: 'read' | 'write') {
  const page = await getPageById(pageId);
  if (!page || page.archivedAt || !(await canUserAccessPage(actor.id, pageId, 'read'))) {
    throw new ApiError(404, 'Page not found');
  }
  if (action === 'write' && !(await canUserAccessPage(actor.id, pageId, 'write'))) {
    throw new ApiError(403, 'You can’t edit this page');
  }
  return page;
}

export async function readPage(actor: Actor, pageId: string): Promise<ApiPage> {
  const page = await readablePage(actor, pageId, 'read');
  return {
    id: page.id,
    projectId: page.projectId,
    parentId: page.parentId,
    title: page.title,
    visibility: page.visibility,
    updatedAt: page.updatedAt.toISOString(),
    markdown: await blocksToMarkdown(page.content),
  };
}

export async function createPageFor(
  actor: Actor,
  projectId: string,
  input: unknown,
): Promise<ApiPage> {
  const data = parseInput(apiCreatePageSchema, input);
  const { orgId, membership, grants } = await projectFor(actor, projectId, 'write');

  if (data.parentId) {
    const parent = await getPageAuthContext(data.parentId);
    if (
      parent?.projectId !== projectId ||
      parent.archived ||
      !(await canUserAccessPage(actor.id, data.parentId, 'write'))
    ) {
      throw new ApiError(400, 'parentId: you can’t add pages there');
    }
  }
  const resource = {
    type: 'page' as const,
    orgId,
    projectId,
    membership,
    grants,
    visibility: data.visibility,
    published: false,
    authorId: actor.id,
  };
  if (!canSetPageVisibility(actor, resource, data.visibility)) {
    throw new ApiError(403, `You can’t create ${data.visibility} pages on this project`);
  }

  const doc = await markdownToDocument(data.markdown);
  // A page made from a snapshot has no Yjs state yet; the collab server seeds the
  // live document from it the first time someone opens the page.
  const page = await createPage({
    projectId,
    parentId: data.parentId ?? null,
    title: data.title,
    visibility: data.visibility,
    content: doc.content,
    contentText: doc.text,
    createdBy: actor.id,
  });
  await recordActivity({
    orgId,
    projectId,
    actorId: actor.id,
    action: 'created',
    entityType: 'page',
    entityId: page.id,
  });
  return readPage(actor, page.id);
}

export async function updatePageFor(
  actor: Actor,
  pageId: string,
  input: unknown,
): Promise<ApiPage> {
  const data = parseInput(apiUpdatePageSchema, input);
  const page = await readablePage(actor, pageId, 'write');

  if (data.markdown !== undefined) {
    try {
      await replacePageMarkdown(page.id, actor.id, data.markdown);
    } catch (error) {
      if (error instanceof PageWriteError) throw new ApiError(error.status, error.message);
      throw error;
    }
  }
  if (data.title !== undefined && data.title !== page.title) {
    await updatePageMeta(page.id, { title: data.title });
  }
  const ctx = await getPageAuthContext(page.id);
  if (ctx) {
    await recordActivity({
      orgId: ctx.orgId,
      projectId: ctx.projectId,
      actorId: actor.id,
      action: 'edited',
      entityType: 'page',
      entityId: page.id,
    });
  }
  return readPage(actor, page.id);
}
