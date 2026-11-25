'use server';

import { revalidatePath } from 'next/cache';
import {
  canUserAccessProject,
  createManualEntry,
  deleteTimeEntry,
  getRunningTimer,
  getTimeEntryById,
  startTimer,
  stopTimer,
  updateTimeEntry,
} from '@radiona/db';
import { getActor } from '@/lib/session';
import type { ActionState } from '@/lib/action-state';

export type { ActionState };

/** "12.50" → 1250 cents. Returns null for blank, undefined for invalid. */
function dollarsToCents(raw: FormDataEntryValue | null): number | null | undefined {
  const value = String(raw ?? '').trim();
  if (!value) return null;
  const parsed = Number.parseFloat(value);
  if (Number.isNaN(parsed) || parsed < 0) return undefined;
  return Math.round(parsed * 100);
}

export async function startTimerAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await getActor();
  if (!actor) return { error: 'You’re signed out. Sign in and try again.' };

  const projectId = String(formData.get('projectId'));
  if (!(await canUserAccessProject(actor.id, projectId, 'write'))) {
    return { error: 'You can’t track time on this project.' };
  }

  const rateCents = dollarsToCents(formData.get('rate'));
  if (rateCents === undefined) return { error: 'Rate must be a positive number.' };

  await startTimer({
    projectId,
    taskId: formData.get('taskId') ? String(formData.get('taskId')) : null,
    userId: actor.id,
    description: String(formData.get('description') ?? '') || undefined,
    rateCents,
  });
  revalidatePath(`/projects/${projectId}/time`);
  return { ok: true, message: 'Timer started.' };
}

/** Stop the actor's currently running timer. */
export async function stopTimerAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await getActor();
  if (!actor) return { error: 'You’re signed out. Sign in and try again.' };

  const running = await getRunningTimer(actor.id);
  if (!running) return { error: 'No timer is running.' };

  await stopTimer(running.id);
  revalidatePath(`/projects/${running.projectId}/time`);
  revalidatePath(String(formData.get('back') ?? '/dashboard/time'));
  return { ok: true, message: 'Timer stopped and saved.' };
}

export async function createManualEntryAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await getActor();
  if (!actor) return { error: 'You’re signed out. Sign in and try again.' };

  const projectId = String(formData.get('projectId'));
  if (!(await canUserAccessProject(actor.id, projectId, 'write'))) {
    return { error: 'You can’t track time on this project.' };
  }

  const minutes = Number.parseInt(String(formData.get('minutes') ?? ''), 10);
  if (Number.isNaN(minutes) || minutes <= 0) {
    return { error: 'Enter how many minutes to log (a whole number above zero).' };
  }

  const rateCents = dollarsToCents(formData.get('rate'));
  if (rateCents === undefined) return { error: 'Rate must be a positive number.' };

  await createManualEntry({
    projectId,
    taskId: formData.get('taskId') ? String(formData.get('taskId')) : null,
    userId: actor.id,
    description: String(formData.get('description') ?? '') || undefined,
    minutes,
    billable: formData.get('billable') === 'on',
    rateCents,
  });
  revalidatePath(`/projects/${projectId}/time`);
  return { ok: true, message: `Logged ${minutes} minutes.` };
}

export async function updateTimeEntryAction(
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
  if (entry.invoiced) return { error: 'This entry is already invoiced and can’t be changed.' };

  const minutes = Number.parseInt(String(formData.get('minutes') ?? ''), 10);
  if (Number.isNaN(minutes) || minutes <= 0) {
    return { error: 'Enter how many minutes to log (a whole number above zero).' };
  }
  const rateCents = dollarsToCents(formData.get('rate'));
  if (rateCents === undefined) return { error: 'Rate must be a positive number.' };

  await updateTimeEntry(entryId, {
    description: String(formData.get('description') ?? '') || null,
    minutes,
    billable: formData.get('billable') === 'on',
    rateCents,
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
