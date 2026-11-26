import { and, asc, eq, isNull } from 'drizzle-orm';
import { isUuid, type Visibility } from '@radiona/shared';
import { db } from '../client';
import { listCommentImages } from './attachments';
import { clients, comments, pages, projects, tasks, users } from '../schema';

export type CommentEntity = 'page' | 'task';

export interface CommentItem {
  id: string;
  parentCommentId: string | null;
  authorId: string | null;
  authorName: string | null;
  authorAvatar: string | null;
  body: string;
  createdAt: Date;
  images: { id: string; filename: string }[];
}

export async function listComments(
  entityType: CommentEntity,
  entityId: string,
): Promise<CommentItem[]> {
  const rows = await db
    .select({
      id: comments.id,
      parentCommentId: comments.parentCommentId,
      authorId: comments.authorId,
      authorName: users.name,
      authorAvatar: users.avatarUrl,
      body: comments.body,
      createdAt: comments.createdAt,
    })
    .from(comments)
    .leftJoin(users, eq(users.id, comments.authorId))
    .where(and(eq(comments.entityType, entityType), eq(comments.entityId, entityId)))
    .orderBy(asc(comments.createdAt));
  const images = await listCommentImages(rows.map((row) => row.id));
  return rows.map((row) => ({
    ...row,
    images: images
      .filter((image) => image.commentId === row.id)
      .map(({ id, filename }) => ({ id, filename })),
  }));
}

export interface CreateCommentInput {
  projectId: string;
  entityType: CommentEntity;
  entityId: string;
  authorId: string;
  body: string;
  parentCommentId?: string | null;
}

export async function createComment(input: CreateCommentInput): Promise<{ id: string }> {
  const [row] = await db
    .insert(comments)
    .values({
      projectId: input.projectId,
      entityType: input.entityType,
      entityId: input.entityId,
      authorId: input.authorId,
      body: input.body,
      parentCommentId: input.parentCommentId ?? null,
    })
    .returning({ id: comments.id });
  if (!row) throw new Error('failed to create comment');
  return row;
}

export async function getCommentById(
  id: string,
): Promise<typeof comments.$inferSelect | undefined> {
  if (!isUuid(id)) return undefined;
  return db.query.comments.findFirst({ where: eq(comments.id, id) });
}

export async function deleteComment(id: string): Promise<void> {
  await db.delete(comments).where(eq(comments.id, id));
}

/** Parent-entity context for authorizing a comment (page or task). */
export type CommentParent =
  | {
      kind: 'page';
      projectId: string;
      orgId: string;
      visibility: Visibility;
      published: boolean;
      authorId: string | null;
    }
  | { kind: 'task'; projectId: string; orgId: string; clientVisible: boolean };

export async function getCommentParent(
  entityType: CommentEntity,
  entityId: string,
): Promise<CommentParent | undefined> {
  if (!isUuid(entityId)) return undefined;
  if (entityType === 'page') {
    const [row] = await db
      .select({
        projectId: pages.projectId,
        orgId: clients.orgId,
        visibility: pages.visibility,
        published: pages.published,
        authorId: pages.createdBy,
      })
      .from(pages)
      .innerJoin(projects, eq(projects.id, pages.projectId))
      .innerJoin(clients, eq(clients.id, projects.clientId))
      .where(and(eq(pages.id, entityId), isNull(pages.archivedAt)))
      .limit(1);
    return row ? { kind: 'page', ...row } : undefined;
  }
  const [row] = await db
    .select({
      projectId: tasks.projectId,
      orgId: clients.orgId,
      clientVisible: tasks.clientVisible,
    })
    .from(tasks)
    .innerJoin(projects, eq(projects.id, tasks.projectId))
    .innerJoin(clients, eq(clients.id, projects.clientId))
    .where(eq(tasks.id, entityId))
    .limit(1);
  return row ? { kind: 'task', ...row } : undefined;
}
