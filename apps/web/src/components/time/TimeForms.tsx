'use client';

import { useFormAction } from '@/lib/use-form-action';
import { useEffect, useRef, useState } from 'react';
import { Pencil, Play, Plus, Square, Trash2 } from 'lucide-react';
import { durationInput, parseDuration } from '@radiona/shared';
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
import { formatMinutes } from '@/lib/status';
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

/** Hours as people type them, with the reading shown so "90" can't pass as minutes. */
function HoursField({ minutes }: { minutes?: number }) {
  const [text, setText] = useState(minutes ? durationInput(minutes) : '');
  const parsed = parseDuration(text);
  return (
    <Field
      label="Hours"
      hint={parsed ? `= ${formatMinutes(parsed)}` : 'Like 1.5, 1:30 or 45m'}
      error={text.trim() && !parsed ? 'Try 1.5, 1:30 or 45m' : undefined}
    >
      <Input
        name="hours"
        required
        autoComplete="off"
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder="1.5"
        className="tabular"
      />
    </Field>
  );
}

/** Filled with the default; clearing it falls back to the default too. */
function RateField({ rateCents, defaultRateCents }: RateProps) {
  const value = rateCents ?? defaultRateCents;
  return (
    <Field
      label="Rate per hour"
      hint={
        defaultRateCents
          ? `Default is ${(defaultRateCents / 100).toFixed(2)}`
          : 'Optional. Set a default in Settings.'
      }
    >
      <Input
        name="rate"
        inputMode="decimal"
        autoComplete="off"
        placeholder="0.00"
        defaultValue={value ? (value / 100).toFixed(2) : ''}
        className="tabular"
      />
    </Field>
  );
}

interface RateProps {
  rateCents?: number | null;
  defaultRateCents: number | null;
}

/** Start / stop the running timer. Kept to a single obvious control. */
export function TimerControl({
  projectId,
  running,
  defaultRateCents,
}: {
  projectId: string;
  running: boolean;
  defaultRateCents: number | null;
}) {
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
      {(close) => (
        <StartTimerForm projectId={projectId} defaultRateCents={defaultRateCents} onDone={close} />
      )}
    </FormDialog>
  );
}

function StartTimerForm({
  projectId,
  defaultRateCents,
  onDone,
}: {
  projectId: string;
  defaultRateCents: number | null;
  onDone?: () => void;
}) {
  const { state, form, pending } = useDialogForm(startTimerAction, onDone);
  return (
    <form {...form} className="flex flex-col gap-3">
      <input type="hidden" name="projectId" value={projectId} />
      <Field label="What are you working on?">
        <Input name="description" autoFocus placeholder="Optional" />
      </Field>
      <RateField defaultRateCents={defaultRateCents} />
      <FormMessage error={state.error} />
      <div className="flex justify-end">
        <Button type="submit" variant="primary" disabled={pending}>
          {pending ? 'Starting…' : 'Start timer'}
        </Button>
      </div>
    </form>
  );
}

function ManualEntryForm({
  projectId,
  defaultRateCents,
  onDone,
}: {
  projectId: string;
  defaultRateCents: number | null;
  onDone?: () => void;
}) {
  const { state, form, pending } = useDialogForm(createManualEntryAction, onDone);
  return (
    <form {...form} className="flex flex-col gap-3">
      <input type="hidden" name="projectId" value={projectId} />
      <Field label="Description">
        <Input name="description" autoFocus placeholder="Optional" />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <HoursField />
        <Field label="Date" hint="Blank means today">
          <Input name="date" type="date" />
        </Field>
        <RateField defaultRateCents={defaultRateCents} />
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

export function AddEntryButton({
  projectId,
  defaultRateCents,
}: {
  projectId: string;
  defaultRateCents: number | null;
}) {
  return (
    <FormDialog label="Add entry" icon={<Plus />} variant="secondary" title="Log time">
      {(close) => (
        <ManualEntryForm projectId={projectId} defaultRateCents={defaultRateCents} onDone={close} />
      )}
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

function EditEntryForm({
  entry,
  defaultRateCents,
  onDone,
}: {
  entry: EditableEntry;
  defaultRateCents: number | null;
  onDone?: () => void;
}) {
  const { state, form, pending } = useDialogForm(updateTimeEntryAction, onDone);
  return (
    <div className="flex flex-col gap-4">
      <form {...form} className="flex flex-col gap-3">
        <input type="hidden" name="entryId" value={entry.id} />
        <Field label="Description">
          <Input name="description" defaultValue={entry.description ?? ''} autoFocus />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <HoursField minutes={entry.minutes} />
          <RateField rateCents={entry.rateCents} defaultRateCents={defaultRateCents} />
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

export function EditEntryButton({
  entry,
  defaultRateCents,
}: {
  entry: EditableEntry;
  defaultRateCents: number | null;
}) {
  return (
    <FormDialog
      label=""
      ariaLabel="Edit time entry"
      icon={<Pencil />}
      variant="ghost"
      size="sm"
      title="Edit time entry"
    >
      {(close) => (
        <EditEntryForm entry={entry} defaultRateCents={defaultRateCents} onDone={close} />
      )}
    </FormDialog>
  );
}
