import {
  canAccess,
  canSeeProjectTime,
  canShareWithClient,
  type Action,
  type CommentResource,
  type PageResource,
} from '@radiona/shared';
import { getUserById } from './users';
import { getMembership, getProjectOrg } from './projects';
import { getPageAuthContext, getPageById } from './pages';
import { getTaskAuthContext } from './tasks';
import { getAttachmentWithOrg } from './attachments';
import { getCommentById, getCommentParent, type CommentEntity } from './comments';

/**
 * Resolve a page authorization decision from the database. Loads the user, the
 * page's org/project/visibility context, and the user's membership role, then
 * runs the shared `canAccess`. Used identically by the web collab-token route
 * and the collab server's onAuthenticate, so both enforce the same rule.
 */
export async function canUserAccessPage(
  userId: string,
  pageId: string,
  action: Action,
  { allowArchived = false }: { allowArchived?: boolean } = {},
): Promise<boolean> {
  const [user, ctx] = await Promise.all([getUserById(userId), getPageAuthContext(pageId)]);
  if (!user || !ctx) return false;
  // An archived page is gone for every purpose except restoring it.
  if (ctx.archived && !allowArchived) return false;
  if (user.orgId !== ctx.orgId) return false;

  const { role: membership, grants } = await getMembership(ctx.projectId, user.id);
  return canAccess(
    { id: user.id, orgId: user.orgId, kind: user.kind, orgRole: user.orgRole },
    {
      type: 'page',
      orgId: ctx.orgId,
      projectId: ctx.projectId,
      membership,
      grants,
      visibility: ctx.visibility,
      published: ctx.published,
      authorId: ctx.authorId,
    },
    action,
  );
}

/** Resolve a task authorization decision (same shape as canUserAccessPage). */
export async function canUserAccessTask(
  userId: string,
  taskId: string,
  action: Action,
): Promise<boolean> {
  const [user, ctx] = await Promise.all([getUserById(userId), getTaskAuthContext(taskId)]);
  if (!user || !ctx) return false;
  if (user.orgId !== ctx.orgId) return false;

  const { role: membership, grants } = await getMembership(ctx.projectId, user.id);
  return canAccess(
    { id: user.id, orgId: user.orgId, kind: user.kind, orgRole: user.orgRole },
    {
      type: 'task',
      orgId: ctx.orgId,
      projectId: ctx.projectId,
      membership,
      grants,
      clientVisible: ctx.clientVisible,
    },
    action,
  );
}

/**
 * Authorize a comment action. Resolves the parent page/task, the user's
 * membership, and runs the shared canAccess for comments. `entityId` identifies
 * the parent entity the comment hangs off of.
 */
export async function canUserAccessComment(
  userId: string,
  entityType: CommentEntity,
  entityId: string,
  action: Action,
  commentAuthorId: string | null = null,
): Promise<boolean> {
  const [user, parent] = await Promise.all([
    getUserById(userId),
    getCommentParent(entityType, entityId),
  ]);
  if (!user || !parent) return false;
  if (user.orgId !== parent.orgId) return false;

  const { role: membership, grants } = await getMembership(parent.projectId, user.id);
  const actor = { id: user.id, orgId: user.orgId, kind: user.kind, orgRole: user.orgRole };

  return canAccess(
    actor,
    {
      type: 'comment',
      orgId: parent.orgId,
      projectId: parent.projectId,
      membership,
      grants,
      authorId: commentAuthorId,
      parent:
        parent.kind === 'page'
          ? {
              type: 'page',
              visibility: parent.visibility,
              published: parent.published,
              authorId: parent.authorId,
            }
          : { type: 'task', clientVisible: parent.clientVisible },
    },
    action,
  );
}

/** Authorize a project-level action (used by file upload/download, feeds). */
export async function canUserAccessProject(
  userId: string,
  projectId: string,
  action: Action,
): Promise<boolean> {
  const [user, ctx] = await Promise.all([getUserById(userId), getProjectOrg(projectId)]);
  if (!user || !ctx) return false;
  if (user.orgId !== ctx.orgId) return false;
  const { role: membership, grants } = await getMembership(projectId, user.id);
  return canAccess(
    { id: user.id, orgId: user.orgId, kind: user.kind, orgRole: user.orgRole },
    { type: 'project', orgId: ctx.orgId, membership, grants },
    action,
  );
}

/** What a public page needs to say whether a signed-out visitor may read it. */
export interface PublicGate {
  slug: string;
  passwordHash: string | null;
}

/**
 * Authorize a file. `userId` is null for a signed-out visitor, who can only ever
 * read images on a public page; `isUnlocked` answers whether that visitor has
 * entered the page's password (it reads a cookie, so the web app supplies it).
 */
export async function canUserAccessAttachment(
  userId: string | null,
  attachmentId: string,
  action: Action,
  isUnlocked: (gate: PublicGate) => boolean = () => false,
): Promise<boolean> {
  const [user, file] = await Promise.all([
    userId ? getUserById(userId) : Promise.resolve(undefined),
    getAttachmentWithOrg(attachmentId),
  ]);
  if (!file || (userId && !user)) return false;
  const actor = user
    ? { id: user.id, orgId: user.orgId, kind: user.kind, orgRole: user.orgRole }
    : null;
  const { role: membership, grants } = user
    ? await getMembership(file.projectId, user.id)
    : { role: null, grants: undefined };
  const base = { orgId: file.orgId, projectId: file.projectId, membership, grants };

  let container: PageResource | CommentResource | undefined;
  if (file.pageId) {
    const page = await getPageById(file.pageId);
    if (!page || page.archivedAt) return false;
    container = {
      type: 'page',
      ...base,
      visibility: page.visibility,
      published: page.published,
      authorId: page.createdBy,
      publicExpired: page.publicExpiresAt !== null && page.publicExpiresAt.getTime() < Date.now(),
      publicUnlocked: page.publicSlug
        ? page.publicPasswordHash === null ||
          isUnlocked({ slug: page.publicSlug, passwordHash: page.publicPasswordHash })
        : false,
    };
  } else if (file.commentId) {
    const comment = await getCommentById(file.commentId);
    const parent = comment && (await getCommentParent(comment.entityType, comment.entityId));
    if (!comment || !parent) return false;
    container = {
      type: 'comment',
      ...base,
      authorId: comment.authorId,
      parent:
        parent.kind === 'page'
          ? {
              type: 'page',
              visibility: parent.visibility,
              published: parent.published,
              authorId: parent.authorId,
            }
          : { type: 'task', clientVisible: parent.clientVisible },
    };
  }

  return canAccess(
    actor,
    { type: 'attachment', ...base, clientVisible: file.clientVisible, container },
    action,
  );
}

/** Project membership management: owner/admin and leads write, staff members read. */
export async function canUserAccessMembers(
  userId: string,
  projectId: string,
  action: Action,
): Promise<boolean> {
  const [user, ctx] = await Promise.all([getUserById(userId), getProjectOrg(projectId)]);
  if (!user || !ctx) return false;
  const { role: membership, grants } = await getMembership(projectId, user.id);
  return canAccess(
    { id: user.id, orgId: user.orgId, kind: user.kind, orgRole: user.orgRole },
    { type: 'members', orgId: ctx.orgId, membership, grants },
    action,
  );
}

async function memberContext(userId: string, projectId: string) {
  const [user, ctx] = await Promise.all([getUserById(userId), getProjectOrg(projectId)]);
  if (!user || !ctx || user.orgId !== ctx.orgId) return null;
  const { role, grants } = await getMembership(projectId, user.id);
  return {
    actor: { id: user.id, orgId: user.orgId, kind: user.kind, orgRole: user.orgRole },
    resource: { orgId: ctx.orgId, membership: role, grants },
  };
}

/** May this user show things on the project to its client (Client/Public, publish, share)? */
export async function canUserShareInProject(userId: string, projectId: string): Promise<boolean> {
  const c = await memberContext(userId, projectId);
  return c ? canShareWithClient(c.actor, c.resource) : false;
}

/** Does this user see everyone's tracked time on the project, or only their own? */
export async function canUserSeeProjectTime(userId: string, projectId: string): Promise<boolean> {
  const c = await memberContext(userId, projectId);
  return c ? canSeeProjectTime(c.actor, c.resource) : false;
}
