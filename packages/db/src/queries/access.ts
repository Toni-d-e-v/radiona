import { canAccess, type Action } from '@radiona/shared';
import { getUserById } from './users';
import { getMembershipRole, getProjectOrg } from './projects';
import { getPageAuthContext } from './pages';
import { getTaskAuthContext } from './tasks';
import { getAttachmentWithOrg } from './attachments';
import { getCommentParent, type CommentEntity } from './comments';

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

  const membership = await getMembershipRole(ctx.projectId, user.id);
  return canAccess(
    { id: user.id, orgId: user.orgId, kind: user.kind, orgRole: user.orgRole },
    {
      type: 'page',
      orgId: ctx.orgId,
      projectId: ctx.projectId,
      membership,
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

  const membership = await getMembershipRole(ctx.projectId, user.id);
  return canAccess(
    { id: user.id, orgId: user.orgId, kind: user.kind, orgRole: user.orgRole },
    {
      type: 'task',
      orgId: ctx.orgId,
      projectId: ctx.projectId,
      membership,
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

  const membership = await getMembershipRole(parent.projectId, user.id);
  const actor = { id: user.id, orgId: user.orgId, kind: user.kind, orgRole: user.orgRole };

  return canAccess(
    actor,
    {
      type: 'comment',
      orgId: parent.orgId,
      projectId: parent.projectId,
      membership,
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
  const membership = await getMembershipRole(projectId, user.id);
  return canAccess(
    { id: user.id, orgId: user.orgId, kind: user.kind, orgRole: user.orgRole },
    { type: 'project', orgId: ctx.orgId, membership },
    action,
  );
}

export async function canUserAccessAttachment(
  userId: string,
  attachmentId: string,
  action: Action,
): Promise<boolean> {
  const [user, file] = await Promise.all([getUserById(userId), getAttachmentWithOrg(attachmentId)]);
  if (!user || !file) return false;
  const membership = await getMembershipRole(file.projectId, user.id);
  return canAccess(
    { id: user.id, orgId: user.orgId, kind: user.kind, orgRole: user.orgRole },
    {
      type: 'attachment',
      orgId: file.orgId,
      projectId: file.projectId,
      membership,
      clientVisible: file.clientVisible,
    },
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
  const membership = await getMembershipRole(projectId, user.id);
  return canAccess(
    { id: user.id, orgId: user.orgId, kind: user.kind, orgRole: user.orgRole },
    { type: 'members', orgId: ctx.orgId, membership },
    action,
  );
}
