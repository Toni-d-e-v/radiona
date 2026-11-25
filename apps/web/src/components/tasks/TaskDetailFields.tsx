'use client';

import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import type { TaskListItem } from '@radiona/db';
import { patchTaskAction, deleteTaskAction } from '@/server/task-actions';
import { Button, Field, Textarea, Input, ConfirmDialog } from '@/components/ui';
import { useAction, formDataOf } from '@/lib/use-action';
import { AssigneeCell, ClientVisibleCell, DueDateCell, PriorityCell, StatusCell } from './cells';

/**
 * The editable body of a task.
 *
 * Description was in the schema and rendered nowhere — there was no task detail
 * view at all, which also meant task comments (supported by the schema, by
 * `canAccess`, and required for client guests) were unreachable in the UI.
 */
export function TaskDetailFields({
  task,
  assignees,
  canWrite,
}: {
  task: TaskListItem;
  assignees: { id: string; name: string }[];
  canWrite: boolean;
}) {
  const { run, pending } = useAction();
  const [title, setTitle] = useState(task.title);
  const [description, setDescription] = useState(task.description ?? '');

  const titleDirty = title.trim() !== task.title && title.trim().length > 0;
  const descriptionDirty = description !== (task.description ?? '');

  return (
    <div className="flex flex-col gap-5">
      <Field label="Title">
        <Input
          value={title}
          disabled={!canWrite}
          onChange={(event) => setTitle(event.target.value)}
          onBlur={() => {
            if (!titleDirty) return;
            void run(() => patchTaskAction(formDataOf({ taskId: task.id, title: title.trim() })), {
              successMessage: 'Task renamed.',
            });
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter') event.currentTarget.blur();
            if (event.key === 'Escape') setTitle(task.title);
          }}
        />
      </Field>

      {/* A two-column definition list keeps the fields aligned and scannable
          rather than stacked as six labelled inputs. */}
      <dl className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-2.5 text-ui">
        <dt className="text-ink-muted">Status</dt>
        <dd>
          <StatusCell task={task} editable={canWrite} />
        </dd>

        <dt className="text-ink-muted">Priority</dt>
        <dd>
          <PriorityCell task={task} editable={canWrite} />
        </dd>

        <dt className="text-ink-muted">Assignee</dt>
        <dd>
          <AssigneeCell task={task} editable={canWrite} assignees={assignees} />
        </dd>

        <dt className="text-ink-muted">Due</dt>
        <dd>
          <DueDateCell task={task} editable={canWrite} />
        </dd>

        <dt className="text-ink-muted">Client</dt>
        <dd className="flex items-center gap-2">
          <ClientVisibleCell task={task} editable={canWrite} />
          <span className="text-meta text-ink-subtle">
            {task.clientVisible ? 'Shown in the portal' : 'Internal only'}
          </span>
        </dd>
      </dl>

      <Field label="Description">
        <Textarea
          rows={5}
          value={description}
          disabled={!canWrite}
          placeholder={canWrite ? 'Add context, links, acceptance criteria…' : 'No description'}
          onChange={(event) => setDescription(event.target.value)}
        />
      </Field>

      {canWrite && descriptionDirty ? (
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="primary"
            size="sm"
            disabled={pending}
            onClick={() => {
              void run(
                () => patchTaskAction(formDataOf({ taskId: task.id, description })),
                { successMessage: 'Description saved.' },
              );
            }}
          >
            Save description
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setDescription(task.description ?? '')}
          >
            Discard
          </Button>
        </div>
      ) : null}

    </div>
  );
}

/** The panel's footer action. Destructive work lives at the edge, not mid-body. */
export function TaskDeleteButton({ taskId, title }: { taskId: string; title: string }) {
  const { run } = useAction();

  return (
    <ConfirmDialog
      title={`Delete “${title}”?`}
      body="The task, its comments and its position on the board are removed permanently. Tracked time stays."
      confirmLabel="Delete task"
      onConfirm={() => {
        void run(() => deleteTaskAction({}, formDataOf({ taskId })));
      }}
      trigger={
        <Button type="button" variant="danger" size="sm">
          <Trash2 />
          Delete task
        </Button>
      }
    />
  );
}
