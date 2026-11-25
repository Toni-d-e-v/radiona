'use server';

import { revalidatePath } from 'next/cache';
import {
  canUserAccessComment,
  createComment,
  deleteComment,
  getCommentById,
  recordActivity,
  createNotification,
  usersByEmails,
} from '@radiona/db';
import { extractMentionEmails } from '@radiona/shared';
import { getActor } from '@/lib/session';
import type { ActionState } from '@/lib/action-state';

export type { ActionState };
import { sendEmail } from '@/lib/email';

function entityLink(entityType: 'page' | 'task', projectId: string, entityId: string): string {
  return entityType === 'page'
    ? `/projects/${projectId}/pages/${entityId}`
    : // Opens the task's detail panel rather than dropping the reader on the list
      // with no idea which task was commented on.
      `/projects/${projectId}/tasks?task=${entityId}`;
}

function revalidateFor(entityType: 'page' | 'task', projectId: string, entityId: string): void {
  revalidatePath(entityLink(entityType, projectId, entityId));
}

export async function createCommentAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await getActor();
  if (!actor) return { error: 'Not signed in.' };

  const entityType = formData.get('entityType') === 'task' ? 'task' : 'page';
  const entityId = String(formData.get('entityId'));
  const projectId = String(formData.get('projectId'));
  const body = String(formData.get('body') ?? '').trim();
  const parentCommentId = formData.get('parentCommentId')
    ? String(formData.get('parentCommentId'))
    : null;

  if (!body) return { error: 'Comment cannot be empty.' };
  if (!(await canUserAccessComment(actor.id, entityType, entityId, 'write'))) {
    return { error: 'You cannot comment here.' };
  }

  await createComment({
    projectId,
    entityType,
    entityId,
    authorId: actor.id,
    body,
    parentCommentId,
  });

  await recordActivity({
    orgId: actor.orgId,
    projectId,
    actorId: actor.id,
    action: 'commented',
    entityType,
    entityId,
  });

  // @-mentions → notify + email (only users in the org; self is skipped).
  const emails = extractMentionEmails(body);
  if (emails.length > 0) {
    const mentioned = await usersByEmails(actor.orgId, emails);
    const link = entityLink(entityType, projectId, entityId);
    for (const user of mentioned) {
      if (user.id === actor.id) continue;
      await createNotification({
        userId: user.id,
        type: 'mention',
        title: 'You were mentioned in a comment',
        body: body.slice(0, 140),
        link,
      });
      await sendEmail({
        to: user.email,
        subject: 'You were mentioned in radiona',
        text: `${body}\n\nView: ${process.env.APP_URL ?? ''}${link}`,
        html: `<p>You were mentioned:</p><blockquote>${body}</blockquote>`,
      });
    }
  }

  revalidateFor(entityType, projectId, entityId);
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

  const entityType = comment.entityType === 'task' ? 'task' : 'page';
  const allowed = await canUserAccessComment(
    actor.id,
    entityType,
    comment.entityId,
    'delete',
    comment.authorId,
  );
  if (!allowed) return { error: 'You can only delete your own comments.' };

  await deleteComment(commentId);
  revalidateFor(entityType, comment.projectId, comment.entityId);
  return { ok: true, message: 'Comment deleted.' };
}
