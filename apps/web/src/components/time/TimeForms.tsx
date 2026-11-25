'use client';

import { useFormAction } from '@/lib/use-form-action';
import { useEffect, useRef } from 'react';
import { Pencil, Play, Plus, Square, Trash2 } from 'lucide-react';
import {
  createManualEntryAction,
  deleteTimeEntryAction,
  startTimerAction,
  stopTimerAction,
  updateTimeEntryAction,
} from '@/server/time-actions';
import { Button, Checkbox, Field, FormMessage, Input } from '@/components/ui';
import { FormDialog } from '@/components/ui/FormDialog';
import { ActionForm } from '@/components/ui/ActionForm';
import { useRefreshOnSuccess } from '@/lib/use-refresh-on-success';
import type { ActionState } from '@/lib/action-state';

function useDialogForm(
  action: (p: ActionState, f: FormData) => Promise<ActionState>,
  onDone?: () => void,
) {
  const [state, form, pending] = useFormAction(action);
  useRefreshOnSuccess(state);
  const done = useRef(onDone);
  useEffect(() => {
    if (state.ok) done.current?.();
  }, [state]);
  return { state, form, pending };
}

/** Start / stop the running timer. Kept to a single obvious control. */
export function TimerControl({ projectId, running }: { projectId: string; running: boolean }) {
  if (running) {
    return (
      <ActionForm action={stopTimerAction}>
        <Button type="submit" variant="danger" size="md">
          <Square />
          Stop timer
        </Button>
      </ActionForm>
    );
  }
  return (
    <FormDialog label="Start timer" icon={<Play />} title="Start a timer">
      {(close) => <StartTimerForm projectId={projectId} onDone={close} />}
    </FormDialog>
  );
}

function StartTimerForm({ projectId, onDone }: { projectId: string; onDone?: () => void }) {
  const { state, form, pending } = useDialogForm(startTimerAction, onDone);
  return (
    <form {...form} className="flex flex-col gap-3">
      <input type="hidden" name="projectId" value={projectId} />
      <Field label="What are you working on?">
        <Input name="description" autoFocus placeholder="Optional" />
      </Field>
      <Field label="Rate per hour" hint="Optional. Used when this time is invoiced.">
        <Input
          name="rate"
          type="number"
          min="0"
          step="0.01"
          placeholder="0.00"
          className="tabular"
        />
      </Field>
      <FormMessage error={state.error} />
      <div className="flex justify-end">
        <Button type="submit" variant="primary" disabled={pending}>
          {pending ? 'Starting…' : 'Start timer'}
        </Button>
      </div>
    </form>
  );
}

function ManualEntryForm({ projectId, onDone }: { projectId: string; onDone?: () => void }) {
  const { state, form, pending } = useDialogForm(createManualEntryAction, onDone);
  return (
    <form {...form} className="flex flex-col gap-3">
      <input type="hidden" name="projectId" value={projectId} />
      <Field label="Description">
        <Input name="description" autoFocus placeholder="Optional" />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Minutes">
          <Input name="minutes" type="number" min="1" required className="tabular" />
        </Field>
        <Field label="Date" hint="Blank means today">
          <Input name="date" type="date" />
        </Field>
        <Field label="Rate per hour" hint="Optional">
          <Input
            name="rate"
            type="number"
            min="0"
            step="0.01"
            placeholder="0.00"
            className="tabular"
          />
        </Field>
      </div>
      <label className="flex items-center gap-2 text-sm text-ink-muted">
        <Checkbox name="billable" defaultChecked />
        Billable
      </label>
      <FormMessage error={state.error} />
      <div className="flex justify-end">
        <Button type="submit" variant="primary" disabled={pending}>
          {pending ? 'Adding…' : 'Add entry'}
        </Button>
      </div>
    </form>
  );
}

export function AddEntryButton({ projectId }: { projectId: string }) {
  return (
    <FormDialog label="Add entry" icon={<Plus />} variant="secondary" title="Log time">
      {(close) => <ManualEntryForm projectId={projectId} onDone={close} />}
    </FormDialog>
  );
}

export interface EditableEntry {
  id: string;
  description: string | null;
  minutes: number;
  billable: boolean;
  rateCents: number | null;
}

function EditEntryForm({ entry, onDone }: { entry: EditableEntry; onDone?: () => void }) {
  const { state, form, pending } = useDialogForm(updateTimeEntryAction, onDone);
  return (
    <div className="flex flex-col gap-4">
      <form {...form} className="flex flex-col gap-3">
        <input type="hidden" name="entryId" value={entry.id} />
        <Field label="Description">
          <Input name="description" defaultValue={entry.description ?? ''} autoFocus />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Minutes">
            <Input
              name="minutes"
              type="number"
              min="1"
              required
              defaultValue={entry.minutes}
              className="tabular"
            />
          </Field>
          <Field label="Rate per hour">
            <Input
              name="rate"
              type="number"
              step="0.01"
              defaultValue={entry.rateCents ? (entry.rateCents / 100).toFixed(2) : ''}
              className="tabular"
            />
          </Field>
        </div>
        <label className="flex items-center gap-2 text-sm text-ink-muted">
          <Checkbox name="billable" defaultChecked={entry.billable} />
          Billable
        </label>
        <FormMessage error={state.error} />
        <div className="flex justify-end">
          <Button type="submit" variant="primary" disabled={pending}>
            {pending ? 'Saving…' : 'Save entry'}
          </Button>
        </div>
      </form>
      {/* Beside the form, never inside it: nested forms are invalid and the outer one wins. */}
      <ActionForm
        action={deleteTimeEntryAction}
        className="border-t border-line pt-3"
        confirm={{
          title: 'Delete this time entry?',
          body: 'The tracked minutes are removed permanently.',
          confirmLabel: 'Delete entry',
        }}
      >
        <input type="hidden" name="entryId" value={entry.id} />
        <Button type="submit" variant="danger" size="sm">
          <Trash2 />
          Delete
        </Button>
      </ActionForm>
    </div>
  );
}

export function EditEntryButton({ entry }: { entry: EditableEntry }) {
  return (
    <FormDialog
      label=""
      ariaLabel="Edit time entry"
      icon={<Pencil />}
      variant="ghost"
      size="sm"
      title="Edit time entry"
    >
      {(close) => <EditEntryForm entry={entry} onDone={close} />}
    </FormDialog>
  );
}
