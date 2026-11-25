'use server';

import { revalidatePath } from 'next/cache';
import {
  canUserAccessTask,
  createTask,
  deleteTask,
  getMembershipRole,
  getTaskAuthContext,
  getTaskById,
  recordActivity,
  reorderTask,
  updateTask,
} from '@radiona/db';
import {
  canAccess,
  createTaskSchema,
  patchTaskSchema,
  reorderTaskSchema,
  setTaskStatusSchema,
  updateTaskSchema,
} from '@radiona/shared';
import { getActor } from '@/lib/session';
import type { ActionState } from '@/lib/action-state';

export type { ActionState };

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

  const membership = await getMembershipRole(parsed.data.projectId, actor.id);
  const allowed = canAccess(
    actor,
    {
      type: 'task',
      orgId: actor.orgId,
      projectId: parsed.data.projectId,
      membership,
      clientVisible: false,
    },
    'write',
  );
  if (!allowed) return { error: 'You cannot add tasks to this project.' };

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

/** Board drag-and-drop status change. Quiet on success, loud on failure. */
export async function setTaskStatusAction(formData: FormData): Promise<ActionState> {
  const actor = await getActor();
  if (!actor) return { error: 'You’re signed out. Sign in and try again.' };

  const parsed = setTaskStatusSchema.safeParse({
    taskId: formData.get('taskId'),
    status: formData.get('status'),
  });
  if (!parsed.success) return { error: 'That status isn’t valid.' };
  if (!(await canUserAccessTask(actor.id, parsed.data.taskId, 'write'))) {
    return { error: 'You can’t change this task.' };
  }

  await updateTask(parsed.data.taskId, { status: parsed.data.status });
  const ctx = await getTaskAuthContext(parsed.data.taskId);
  if (ctx) revalidatePath(`/projects/${ctx.projectId}/tasks`);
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
    revalidatePath(`/projects/${ctx.projectId}/tasks`);
    revalidatePath('/dashboard/tasks');
  }
  return { ok: true };
}

/** Read a task's current field values, for optimistic rollback and undo. */
export async function getTaskSnapshotAction(
  taskId: string,
): Promise<{ status?: string; priority?: string } | null> {
  const actor = await getActor();
  if (!actor) return null;
  if (!(await canUserAccessTask(actor.id, taskId, 'read'))) return null;
  const task = await getTaskById(taskId);
  return task ? { status: task.status, priority: task.priority } : null;
}

/** Inline row edit from the task table. */
export async function updateTaskAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await getActor();
  if (!actor) return { error: 'You’re signed out. Sign in and try again.' };

  const parsed = updateTaskSchema.safeParse({
    taskId: formData.get('taskId'),
    title: formData.get('title') ?? undefined,
    description: formData.get('description') ?? undefined,
    status: formData.get('status') ?? undefined,
    priority: formData.get('priority') ?? undefined,
    assigneeId: formData.get('assigneeId') ?? undefined,
    dueDate: formData.get('dueDate') ?? undefined,
    clientVisible: formData.get('clientVisible') === 'on',
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Invalid input' };

  if (!(await canUserAccessTask(actor.id, parsed.data.taskId, 'write'))) {
    return { error: 'You can’t edit this task.' };
  }

  await updateTask(parsed.data.taskId, {
    title: parsed.data.title,
    description: parsed.data.description || null,
    status: parsed.data.status,
    priority: parsed.data.priority,
    assigneeId: parsed.data.assigneeId ? parsed.data.assigneeId : null,
    dueDate: parsed.data.dueDate ? parsed.data.dueDate : null,
    clientVisible: parsed.data.clientVisible,
  });
  const ctx = await getTaskAuthContext(parsed.data.taskId);
  if (ctx) revalidatePath(`/projects/${ctx.projectId}/tasks`);
  return { ok: true, message: 'Task saved.' };
}

export async function deleteTaskAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await getActor();
  if (!actor) return { error: 'You’re signed out. Sign in and try again.' };

  const taskId = String(formData.get('taskId'));
  if (!(await canUserAccessTask(actor.id, taskId, 'write'))) {
    return { error: 'You can’t delete this task.' };
  }
  const ctx = await getTaskAuthContext(taskId);
  await deleteTask(taskId);
  if (ctx) revalidatePath(`/projects/${ctx.projectId}/tasks`);
  return { ok: true, message: 'Task deleted.' };
}
