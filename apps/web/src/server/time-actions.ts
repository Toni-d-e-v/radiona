'use server';

import { revalidatePath } from 'next/cache';
import {
  canUserAccessProject,
  createManualEntry,
  deleteTimeEntry,
  getDefaultRate,
  getRunningTimer,
  getTaskById,
  getTimeEntryById,
  startTimer,
  stopTimer,
  updateTimeEntry,
} from '@radiona/db';
import { manualEntrySchema, startTimerSchema, updateEntrySchema } from '@radiona/shared';
import { formatMinutes } from '@/lib/status';
import { getActor } from '@/lib/session';
import type { ActionState } from '@/lib/action-state';

export type { ActionState };

function firstError(issues: { message: string }[]): string {
  return issues[0]?.message ?? 'Invalid input';
}

/** A task may only be billed to the project it belongs to. */
async function taskInProject(taskId: string | undefined, projectId: string): Promise<boolean> {
  if (!taskId) return true;
  return (await getTaskById(taskId))?.projectId === projectId;
}

export async function startTimerAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await getActor();
  if (!actor) return { error: 'You’re signed out. Sign in and try again.' };

  const parsed = startTimerSchema.safeParse({
    projectId: formData.get('projectId'),
    taskId: formData.get('taskId') ?? '',
    description: formData.get('description') ?? '',
    rate: formData.get('rate') ?? '',
  });
  if (!parsed.success) return { error: firstError(parsed.error.issues) };
  const { projectId, taskId, description, rate } = parsed.data;
  if (!(await canUserAccessProject(actor.id, projectId, 'write'))) {
    return { error: 'You can’t track time on this project.' };
  }
  if (!(await taskInProject(taskId, projectId))) return { error: 'That task isn’t here.' };

  await startTimer({
    projectId,
    taskId: taskId || null,
    userId: actor.id,
    description: description || undefined,
    // Stored now, so a later change of the default never rewrites logged work.
    rateCents: rate ?? (await getDefaultRate(projectId)),
  });
  revalidatePath(`/projects/${projectId}/time`);
  return { ok: true, message: 'Timer started.' };
}

/** Stop the actor's currently running timer. */
export async function stopTimerAction(
  _prev: ActionState,
  _formData: FormData,
): Promise<ActionState> {
  const actor = await getActor();
  if (!actor) return { error: 'You’re signed out. Sign in and try again.' };

  const running = await getRunningTimer(actor.id);
  if (!running) return { error: 'No timer is running.' };

  await stopTimer(running.id);
  revalidatePath(`/projects/${running.projectId}/time`);
  revalidatePath('/dashboard/time');
  return { ok: true, message: 'Timer stopped and saved.' };
}

export async function createManualEntryAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await getActor();
  if (!actor) return { error: 'You’re signed out. Sign in and try again.' };

  const parsed = manualEntrySchema.safeParse({
    projectId: formData.get('projectId'),
    taskId: formData.get('taskId') ?? '',
    description: formData.get('description') ?? '',
    rate: formData.get('rate') ?? '',
    minutes: formData.get('hours') ?? '',
    billable: formData.get('billable') === 'on',
    date: formData.get('date') ?? '',
  });
  if (!parsed.success) return { error: firstError(parsed.error.issues) };
  const { projectId, taskId, description, rate, minutes, billable, date } = parsed.data;
  if (!(await canUserAccessProject(actor.id, projectId, 'write'))) {
    return { error: 'You can’t track time on this project.' };
  }
  if (!(await taskInProject(taskId, projectId))) return { error: 'That task isn’t here.' };

  await createManualEntry({
    projectId,
    taskId: taskId || null,
    userId: actor.id,
    description: description || undefined,
    minutes,
    billable,
    // Stored now, so a later change of the default never rewrites logged work.
    rateCents: rate ?? (await getDefaultRate(projectId)),
    startedAt: date ? new Date(`${date}T12:00:00Z`) : undefined,
  });
  revalidatePath(`/projects/${projectId}/time`);
  return { ok: true, message: `Logged ${formatMinutes(minutes)}.` };
}

export async function updateTimeEntryAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await getActor();
  if (!actor) return { error: 'You’re signed out. Sign in and try again.' };

  const parsed = updateEntrySchema.safeParse({
    entryId: formData.get('entryId'),
    description: formData.get('description') ?? '',
    rate: formData.get('rate') ?? '',
    minutes: formData.get('hours') ?? '',
    billable: formData.get('billable') === 'on',
  });
  if (!parsed.success) return { error: firstError(parsed.error.issues) };
  const { entryId, description, rate, minutes, billable } = parsed.data;
  const entry = await getTimeEntryById(entryId);
  if (!entry) return { error: 'That entry no longer exists.' };
  if (!(await canUserAccessProject(actor.id, entry.projectId, 'write'))) {
    return { error: 'You can’t edit time on this project.' };
  }
  if (entry.invoiced) return { error: 'This entry is already invoiced and can’t be changed.' };

  await updateTimeEntry(entryId, {
    description: description || null,
    minutes,
    billable,
    // Stored now, so a later change of the default never rewrites logged work.
    rateCents: rate ?? (await getDefaultRate(entry.projectId)),
  });
  revalidatePath(`/projects/${entry.projectId}/time`);
  return { ok: true, message: 'Entry updated.' };
}

export async function deleteTimeEntryAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await getActor();
  if (!actor) return { error: 'You’re signed out. Sign in and try again.' };

  const entryId = String(formData.get('entryId'));
  const entry = await getTimeEntryById(entryId);
  if (!entry) return { error: 'That entry no longer exists.' };
  if (!(await canUserAccessProject(actor.id, entry.projectId, 'write'))) {
    return { error: 'You can’t edit time on this project.' };
  }
  if (entry.invoiced) return { error: 'This entry is already invoiced and can’t be deleted.' };

  await deleteTimeEntry(entryId);
  revalidatePath(`/projects/${entry.projectId}/time`);
  return { ok: true, message: 'Entry deleted.' };
}
