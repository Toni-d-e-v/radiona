'use server';

import { revalidatePath } from 'next/cache';
import {
  canUserAccessProject,
  canUserAccessTask,
  canUserShareInProject,
  createTask,
  deleteTask,
  getUserById,
  getTaskAuthContext,
  getTaskById,
  recordActivity,
  reorderTask,
  updateTask,
} from '@radiona/db';
import { createTaskSchema, patchTaskSchema, reorderTaskSchema } from '@radiona/shared';
import { notifyUser } from '@/lib/notify';
import { getActor } from '@/lib/session';
import type { ActionState } from '@/lib/action-state';

export async function createTaskAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await getActor();
  if (!actor) return { error: 'Not signed in.' };

  const parsed = createTaskSchema.safeParse({
    projectId: formData.get('projectId'),
    title: formData.get('title'),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Invalid input' };

  if (!(await canUserAccessProject(actor.id, parsed.data.projectId, 'write'))) {
    return { error: 'You cannot add tasks to this project.' };
  }

  const task = await createTask({
    projectId: parsed.data.projectId,
    title: parsed.data.title,
    createdBy: actor.id,
  });
  await recordActivity({
    orgId: actor.orgId,
    projectId: parsed.data.projectId,
    actorId: actor.id,
    action: 'created',
    entityType: 'task',
    entityId: task.id,
  });
  revalidatePath(`/projects/${parsed.data.projectId}/tasks`);
  return { ok: true };
}

/**
 * Board drag: status + position in one write. Quiet on success — the card has
 * already moved under the user's cursor, so a toast would only be noise. Loud on
 * failure, because the optimistic move has to be rolled back.
 */
export async function reorderTaskAction(formData: FormData): Promise<ActionState> {
  const actor = await getActor();
  if (!actor) return { error: 'You’re signed out. Sign in and try again.' };

  const beforeTaskId = formData.get('beforeTaskId');
  const parsed = reorderTaskSchema.safeParse({
    taskId: formData.get('taskId'),
    status: formData.get('status'),
    beforeTaskId: beforeTaskId ? String(beforeTaskId) : null,
  });
  if (!parsed.success) return { error: 'That move isn’t valid.' };

  if (!(await canUserAccessTask(actor.id, parsed.data.taskId, 'write'))) {
    return { error: 'You can’t change this task.' };
  }

  await reorderTask(parsed.data.taskId, parsed.data.status, parsed.data.beforeTaskId ?? null);
  const ctx = await getTaskAuthContext(parsed.data.taskId);
  if (ctx) revalidatePath(`/projects/${ctx.projectId}/tasks`);
  return { ok: true };
}

/**
 * Single-cell edit from the task grid. Only the keys present in the form are
 * written, so changing an assignee cannot silently clear a due date.
 */
export async function patchTaskAction(formData: FormData): Promise<ActionState> {
  const actor = await getActor();
  if (!actor) return { error: 'You’re signed out. Sign in and try again.' };

  const raw: Record<string, unknown> = { taskId: formData.get('taskId') };
  for (const key of ['title', 'status', 'priority', 'assigneeId', 'dueDate'] as const) {
    if (formData.has(key)) raw[key] = String(formData.get(key));
  }
  if (formData.has('description')) raw.description = String(formData.get('description'));
  if (formData.has('clientVisible')) raw.clientVisible = formData.get('clientVisible') === 'on';

  const parsed = patchTaskSchema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Invalid input' };

  if (!(await canUserAccessTask(actor.id, parsed.data.taskId, 'write'))) {
    return { error: 'You can’t edit this task.' };
  }

  const { taskId, ...patch } = parsed.data;
  const before = await getTaskById(taskId);
  if (!before) return { error: 'That task no longer exists.' };
  if (
    patch.clientVisible !== undefined &&
    patch.clientVisible !== before.clientVisible &&
    !(await canUserShareInProject(actor.id, before.projectId))
  ) {
    return { error: 'You can’t change what the client sees on this project.' };
  }

  // An assignee has to be staff who can actually open the task.
  if (patch.assigneeId) {
    const assignee = await getUserById(patch.assigneeId);
    if (assignee?.kind !== 'staff' || !(await canUserAccessTask(assignee.id, taskId, 'read'))) {
      return { error: 'That person isn’t on this project. Add them to the team first.' };
    }
  }

  await updateTask(taskId, {
    ...(patch.title !== undefined ? { title: patch.title } : {}),
    ...(patch.description !== undefined ? { description: patch.description || null } : {}),
    ...(patch.status !== undefined ? { status: patch.status } : {}),
    ...(patch.priority !== undefined ? { priority: patch.priority } : {}),
    ...(patch.assigneeId !== undefined ? { assigneeId: patch.assigneeId || null } : {}),
    ...(patch.dueDate !== undefined ? { dueDate: patch.dueDate || null } : {}),
    ...(patch.clientVisible !== undefined ? { clientVisible: patch.clientVisible } : {}),
  });

  const ctx = await getTaskAuthContext(taskId);
  if (ctx) {
    const log = (action: string) =>
      recordActivity({
        orgId: ctx.orgId,
        projectId: ctx.projectId,
        actorId: actor.id,
        action,
        entityType: 'task',
        entityId: taskId,
      });
    if (patch.status !== undefined && patch.status !== before.status) {
      await log(patch.status === 'done' ? 'completed' : 'updated');
    }
    if (patch.assigneeId && patch.assigneeId !== before.assigneeId) {
      await log('assigned');
      if (patch.assigneeId !== actor.id) {
        await notifyUser(patch.assigneeId, {
          type: 'assignment',
          title: `You were assigned “${patch.title ?? before.title}”`,
          staffLink: `/projects/${ctx.projectId}/tasks?task=${taskId}`,
        });
      }
    }
    revalidatePath(`/projects/${ctx.projectId}/tasks`);
    revalidatePath('/dashboard/tasks');
  }
  return { ok: true };
}

export async function deleteTaskAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await getActor();
  if (!actor) return { error: 'You’re signed out. Sign in and try again.' };

  const taskId = String(formData.get('taskId'));
  if (!(await canUserAccessTask(actor.id, taskId, 'delete'))) {
    return { error: 'You can’t delete this task.' };
  }
  const ctx = await getTaskAuthContext(taskId);
  await deleteTask(taskId);
  if (ctx) {
    await recordActivity({
      orgId: ctx.orgId,
      projectId: ctx.projectId,
      actorId: actor.id,
      action: 'deleted',
      entityType: 'task',
    });
    revalidatePath(`/projects/${ctx.projectId}/tasks`);
  }
  return { ok: true, message: 'Task deleted.' };
}
