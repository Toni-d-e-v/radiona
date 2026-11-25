'use server';

import { revalidatePath } from 'next/cache';
import {
  canUserAccessComment,
  createComment,
  deleteComment,
  getCommentById,
  getCommentParent,
  recordActivity,
  usersByEmails,
} from '@radiona/db';
import { commentSchema, extractMentionEmails } from '@radiona/shared';
import type { ActionState } from '@/lib/action-state';
import { notifyUser } from '@/lib/notify';
import { getActor } from '@/lib/session';

export type { ActionState };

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

  await createComment({
    projectId: parent.projectId,
    entityType,
    entityId,
    authorId: actor.id,
    body,
    parentCommentId,
  });
  await recordActivity({
    orgId: parent.orgId,
    projectId: parent.projectId,
    actorId: actor.id,
    action: 'commented on',
    entityType,
    entityId,
  });

  const emails = extractMentionEmails(body);
  const mentioned = new Set((await usersByEmails(parent.orgId, emails)).map((user) => user.id));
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
      body,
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
