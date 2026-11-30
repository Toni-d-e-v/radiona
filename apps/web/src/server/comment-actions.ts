'use server';

import { randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import {
  canUserAccessComment,
  createComment,
  deleteComment,
  getCommentById,
  getCommentParent,
  recordActivity,
  usersByEmails,
  usersByIds,
  createAttachment,
} from '@radiona/db';
import {
  commentSchema,
  extractMentionEmails,
  extractMentionIds,
  mentionsToText,
} from '@radiona/shared';
import type { ActionState } from '@/lib/action-state';
import { MAX_IMAGE_BYTES, sniffImage } from '@/lib/images';
import { notifyUser } from '@/lib/notify';
import { getStorage } from '@/lib/storage';
import { getActor } from '@/lib/session';

function staffLink(entityType: 'page' | 'task', projectId: string, entityId: string): string {
  return entityType === 'page'
    ? `/projects/${projectId}/pages/${entityId}`
    : // Opens the task's detail panel rather than dropping the reader on the list
      // with no idea which task was commented on.
      `/projects/${projectId}/tasks?task=${entityId}`;
}

function clientLink(entityType: 'page' | 'task', entityId: string): string {
  return entityType === 'page' ? `/portal/pages/${entityId}` : `/portal/tasks/${entityId}`;
}

function revalidateFor(entityType: 'page' | 'task', projectId: string, entityId: string): void {
  revalidatePath(
    entityType === 'page'
      ? `/projects/${projectId}/pages/${entityId}`
      : `/projects/${projectId}/tasks`,
  );
  revalidatePath(clientLink(entityType, entityId));
}

const MAX_COMMENT_IMAGES = 6;

export async function createCommentAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await getActor();
  if (!actor) return { error: 'You’re signed out. Sign in and try again.' };

  const parsed = commentSchema.safeParse({
    entityType: formData.get('entityType'),
    entityId: formData.get('entityId'),
    body: formData.get('body') ?? '',
    parentCommentId: formData.get('parentCommentId') || null,
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Invalid input' };
  const { entityType, entityId, body } = parsed.data;

  // Checked before anything is written, so a bad image never leaves half a comment.
  const files = formData
    .getAll('images')
    .filter((value): value is File => value instanceof File && value.size > 0);
  if (!body && files.length === 0) return { error: 'Write something or add an image.' };
  if (files.length > MAX_COMMENT_IMAGES) {
    return { error: `Add up to ${MAX_COMMENT_IMAGES} images per comment.` };
  }
  const images: { file: File; data: Buffer; mimeType: string }[] = [];
  for (const file of files) {
    if (file.size > MAX_IMAGE_BYTES) return { error: `${file.name} is over 10 MB.` };
    const data = Buffer.from(await file.arrayBuffer());
    const mimeType = sniffImage(data);
    if (!mimeType) return { error: `${file.name} isn’t a PNG, JPEG, GIF or WebP image.` };
    images.push({ file, data, mimeType });
  }

  if (!(await canUserAccessComment(actor.id, entityType, entityId, 'write'))) {
    return { error: 'You cannot comment here.' };
  }
  // The project comes from the parent, never from the form.
  const parent = await getCommentParent(entityType, entityId);
  if (!parent) return { error: 'That item no longer exists.' };

  let parentCommentId: string | null = null;
  let repliedTo: string | null = null;
  if (parsed.data.parentCommentId) {
    const target = await getCommentById(parsed.data.parentCommentId);
    if (!target || target.entityType !== entityType || target.entityId !== entityId) {
      return { error: 'The comment you’re replying to no longer exists.' };
    }
    // Threads are two levels deep: replying to a reply joins its thread.
    parentCommentId = target.parentCommentId ?? target.id;
    repliedTo = target.authorId;
  }

  const comment = await createComment({
    projectId: parent.projectId,
    entityType,
    entityId,
    authorId: actor.id,
    body,
    parentCommentId,
  });
  for (const image of images) {
    const safe = image.file.name.replace(/[^\w.-]+/g, '_').slice(0, 120) || 'image';
    const storageKey = `${parent.projectId}/${randomUUID()}-${safe}`;
    await getStorage().put(storageKey, image.data, image.mimeType);
    await createAttachment({
      projectId: parent.projectId,
      commentId: comment.id,
      uploaderId: actor.id,
      storageKey,
      filename: image.file.name.slice(0, 200) || 'image',
      mimeType: image.mimeType,
      sizeBytes: image.file.size,
    });
  }
  await recordActivity({
    orgId: parent.orgId,
    projectId: parent.projectId,
    actorId: actor.id,
    action: 'commented on',
    entityType,
    entityId,
  });

  const [byEmail, byId] = await Promise.all([
    usersByEmails(parent.orgId, extractMentionEmails(body)),
    usersByIds(parent.orgId, extractMentionIds(body)),
  ]);
  const mentioned = new Set([...byEmail, ...byId].map((user) => user.id));
  const recipients = new Set(mentioned);
  if (repliedTo) recipients.add(repliedTo);
  recipients.delete(actor.id);

  for (const userId of recipients) {
    // The notification carries the comment text, so it goes only to people who can read it.
    if (!(await canUserAccessComment(userId, entityType, entityId, 'read'))) continue;
    await notifyUser(userId, {
      type: mentioned.has(userId) ? 'mention' : 'comment',
      title: mentioned.has(userId)
        ? 'You were mentioned in a comment'
        : 'Someone replied to your comment',
      body: mentionsToText(body) || 'Shared an image.',
      staffLink: staffLink(entityType, parent.projectId, entityId),
      clientLink: clientLink(entityType, entityId),
    });
  }

  revalidateFor(entityType, parent.projectId, entityId);
  return { ok: true };
}

export async function deleteCommentAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await getActor();
  if (!actor) return { error: 'You’re signed out. Sign in and try again.' };

  const commentId = String(formData.get('commentId'));
  const comment = await getCommentById(commentId);
  if (!comment) return { error: 'That comment no longer exists.' };

  const allowed = await canUserAccessComment(
    actor.id,
    comment.entityType,
    comment.entityId,
    'delete',
    comment.authorId,
  );
  if (!allowed) return { error: 'You can only delete your own comments.' };

  await deleteComment(commentId);
  revalidateFor(comment.entityType, comment.projectId, comment.entityId);
  return { ok: true, message: 'Comment deleted.' };
}
