'use client';

import { useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import type { TaskListItem, TaskPriority, TaskStatus } from '@radiona/db';
import { patchTaskAction } from '@/server/task-actions';
import { Avatar, Badge, Popover, RelativeDate, VisibilityChip } from '@/components/ui';
import { useAction, formDataOf } from '@/lib/use-action';
import { taskPriorityLabel, taskPriorityTone, taskStatusLabel, taskStatusTone } from '@/lib/status';
import { cn } from '@/lib/cn';

const STATUSES: TaskStatus[] = ['todo', 'in_progress', 'blocked', 'done'];
const PRIORITIES: TaskPriority[] = ['low', 'medium', 'high', 'urgent'];

/**
 * Inline cell editors.
 *
 * Every one of these commits on selection: there is no Save button, because a
 * Save button per row is what turned a task list into a wall of forms. The value
 * changes locally the instant you pick it and the write happens behind you, so
 * editing ten cells costs ten clicks rather than ten clicks plus ten saves plus
 * ten page reloads.
 *
 * Read-only callers render the same chips without the trigger, so a viewer and
 * an editor see the same table.
 */

/** Wraps a value in a popover trigger, or renders it plainly when read-only. */
function EditableCell({
  editable,
  label,
  display,
  children,
}: {
  editable: boolean;
  label: string;
  display: React.ReactNode;
  children: React.ReactNode;
}) {
  if (!editable) return <>{display}</>;

  return (
    <Popover
      label={label}
      trigger={
        <button
          type="button"
          aria-label={label}
          className="group -ml-1 inline-flex max-w-[12rem] items-center gap-1 rounded px-1 py-0.5 text-left transition-colors hover:bg-surface-sunken"
        >
          {display}
          <ChevronDown
            className="size-3 shrink-0 text-ink-subtle opacity-0 transition-opacity group-hover:opacity-100 max-sm:hidden"
            aria-hidden
          />
        </button>
      }
    >
      {children}
    </Popover>
  );
}

function Option({
  selected,
  onSelect,
  children,
}: {
  selected: boolean;
  onSelect: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className={cn(
        'flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-ui text-ink',
        'transition-colors hover:bg-surface-sunken',
      )}
    >
      <span className="min-w-0 flex-1">{children}</span>
      {selected ? <Check className="size-3.5 shrink-0 text-accent-ink" aria-hidden /> : null}
    </button>
  );
}

/** Optimistic single-field write shared by every cell below. */
function useFieldPatch<T extends string | boolean>(taskId: string, initial: T) {
  const { run } = useAction();
  const [value, setValue] = useState<T>(initial);
  // The same task is on screen more than once (grid row, card, panel). When the
  // server value changes under this copy, follow it.
  const [seen, setSeen] = useState<T>(initial);
  if (seen !== initial) {
    setSeen(initial);
    setValue(initial);
  }

  async function commit(next: T, field: string): Promise<void> {
    if (next === value) return;
    const previous = value;
    await run(() => patchTaskAction(formDataOf({ taskId, [field]: next })), {
      successMessage: null,
      optimistic: () => setValue(next),
      rollback: () => setValue(previous),
    });
  }

  return { value, commit };
}

export function StatusCell({ task, editable }: { task: TaskListItem; editable: boolean }) {
  const field = useFieldPatch<TaskStatus>(task.id, task.status);
  const display = <Badge tone={taskStatusTone(field.value)}>{taskStatusLabel(field.value)}</Badge>;

  return (
    <EditableCell
      editable={editable}
      label={`Status: ${taskStatusLabel(field.value)}`}
      display={display}
    >
      {STATUSES.map((status) => (
        <Option
          key={status}
          selected={status === field.value}
          onSelect={() => void field.commit(status, 'status')}
        >
          <Badge tone={taskStatusTone(status)}>{taskStatusLabel(status)}</Badge>
        </Option>
      ))}
    </EditableCell>
  );
}

export function PriorityCell({ task, editable }: { task: TaskListItem; editable: boolean }) {
  const field = useFieldPatch<TaskPriority>(task.id, task.priority);
  const display = (
    <Badge tone={taskPriorityTone(field.value)}>{taskPriorityLabel(field.value)}</Badge>
  );

  return (
    <EditableCell
      editable={editable}
      label={`Priority: ${taskPriorityLabel(field.value)}`}
      display={display}
    >
      {PRIORITIES.map((priority) => (
        <Option
          key={priority}
          selected={priority === field.value}
          onSelect={() => void field.commit(priority, 'priority')}
        >
          <Badge tone={taskPriorityTone(priority)}>{taskPriorityLabel(priority)}</Badge>
        </Option>
      ))}
    </EditableCell>
  );
}

export function AssigneeCell({
  task,
  editable,
  assignees,
}: {
  task: TaskListItem;
  editable: boolean;
  assignees: { id: string; name: string }[];
}) {
  const field = useFieldPatch<string>(task.id, task.assigneeId ?? '');
  const current = assignees.find((person) => person.id === field.value);
  const name = current?.name ?? (field.value ? task.assigneeName : null);

  const display = (
    <span className="inline-flex min-w-0 items-center gap-1.5">
      <Avatar name={name} size="sm" />
      <span className="truncate text-ink-muted">{name ?? 'Unassigned'}</span>
    </span>
  );

  return (
    <EditableCell editable={editable} label={`Assignee: ${name ?? 'unassigned'}`} display={display}>
      <Option selected={!field.value} onSelect={() => void field.commit('', 'assigneeId')}>
        <span className="inline-flex items-center gap-1.5">
          <Avatar name={null} size="sm" />
          Unassigned
        </span>
      </Option>
      {assignees.map((person) => (
        <Option
          key={person.id}
          selected={person.id === field.value}
          onSelect={() => void field.commit(person.id, 'assigneeId')}
        >
          <span className="inline-flex min-w-0 items-center gap-1.5">
            <Avatar name={person.name} size="sm" />
            <span className="truncate">{person.name}</span>
          </span>
        </Option>
      ))}
    </EditableCell>
  );
}

export function DueDateCell({ task, editable }: { task: TaskListItem; editable: boolean }) {
  const field = useFieldPatch<string>(task.id, task.dueDate ?? '');
  const open = task.status !== 'done';
  const display = <RelativeDate date={field.value || null} due={open} />;

  return (
    <EditableCell editable={editable} label="Due date" display={display}>
      <div className="flex flex-col gap-2 p-1.5">
        <input
          type="date"
          defaultValue={field.value}
          // On blur, not change: a half-typed year fires change with a wrong date.
          onBlur={(event) => void field.commit(event.target.value, 'dueDate')}
          onKeyDown={(event) => {
            if (event.key === 'Enter') event.currentTarget.blur();
          }}
          className="h-8 rounded border border-line bg-surface px-2 text-ui text-ink"
          aria-label="Due date"
        />
        {field.value ? (
          <button
            type="button"
            onClick={() => void field.commit('', 'dueDate')}
            className="rounded px-2 py-1 text-left text-ui text-ink-muted transition-colors hover:bg-surface-sunken hover:text-ink"
          >
            Clear due date
          </button>
        ) : null}
      </div>
    </EditableCell>
  );
}

export function ClientVisibleCell({ task, editable }: { task: TaskListItem; editable: boolean }) {
  const field = useFieldPatch<boolean>(task.id, task.clientVisible);

  if (!editable) {
    return field.value ? (
      <VisibilityChip visibility="client" compact />
    ) : (
      <VisibilityChip visibility="internal" compact />
    );
  }

  return (
    <button
      type="button"
      onClick={() => void field.commit(!field.value, 'clientVisible')}
      aria-pressed={field.value}
      aria-label={field.value ? 'Visible to the client' : 'Internal only'}
      className="rounded p-0.5 transition-colors hover:bg-surface-sunken"
    >
      <VisibilityChip visibility={field.value ? 'client' : 'internal'} compact />
    </button>
  );
}
