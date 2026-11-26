import { isUuid } from '@radiona/shared';
import { and, asc, desc, eq, inArray, isNull } from 'drizzle-orm';
import { db } from '../client';
import { attachments, clients, projects } from '../schema';

export type AttachmentRow = typeof attachments.$inferSelect;

export interface CreateAttachmentInput {
  projectId: string;
  uploaderId: string;
  storageKey: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  pageId?: string | null;
  commentId?: string | null;
}

export async function createAttachment(input: CreateAttachmentInput): Promise<AttachmentRow> {
  const [row] = await db.insert(attachments).values(input).returning();
  if (!row) throw new Error('failed to create attachment');
  return row;
}

/** The project's own files — not images placed in documents or comments. */
export async function listAttachments(projectId: string): Promise<AttachmentRow[]> {
  return db
    .select()
    .from(attachments)
    .where(
      and(
        eq(attachments.projectId, projectId),
        isNull(attachments.pageId),
        isNull(attachments.commentId),
      ),
    )
    .orderBy(desc(attachments.createdAt));
}

/** Attachment plus the owning org id (for access checks on download). */
export async function getAttachmentWithOrg(
  id: string,
): Promise<(AttachmentRow & { orgId: string }) | undefined> {
  if (!isUuid(id)) return undefined;
  const [row] = await db
    .select({
      id: attachments.id,
      projectId: attachments.projectId,
      uploaderId: attachments.uploaderId,
      storageKey: attachments.storageKey,
      filename: attachments.filename,
      mimeType: attachments.mimeType,
      sizeBytes: attachments.sizeBytes,
      clientVisible: attachments.clientVisible,
      pageId: attachments.pageId,
      commentId: attachments.commentId,
      createdAt: attachments.createdAt,
      orgId: clients.orgId,
    })
    .from(attachments)
    .innerJoin(projects, eq(projects.id, attachments.projectId))
    .innerJoin(clients, eq(clients.id, projects.clientId))
    .where(and(eq(attachments.id, id)))
    .limit(1);
  return row;
}

export async function setAttachmentClientVisible(id: string, visible: boolean): Promise<void> {
  await db.update(attachments).set({ clientVisible: visible }).where(eq(attachments.id, id));
}

export async function deleteAttachment(id: string): Promise<void> {
  await db.delete(attachments).where(eq(attachments.id, id));
}

export interface CommentImage {
  id: string;
  commentId: string;
  filename: string;
}

/** Images attached to these comments, in upload order. */
export async function listCommentImages(commentIds: string[]): Promise<CommentImage[]> {
  if (commentIds.length === 0) return [];
  const rows = await db
    .select({
      id: attachments.id,
      commentId: attachments.commentId,
      filename: attachments.filename,
    })
    .from(attachments)
    .where(inArray(attachments.commentId, commentIds))
    .orderBy(asc(attachments.createdAt));
  return rows.flatMap((row) => (row.commentId ? [{ ...row, commentId: row.commentId }] : []));
}
