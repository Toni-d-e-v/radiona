'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { CheckSquare, Columns3, Rows3 } from 'lucide-react';
import type { TaskListItem } from '@radiona/db';
import { DataGrid, EmptyState, type Column } from '@/components/ui';
import { TaskBoard } from './TaskBoard';
import { AssigneeCell, ClientVisibleCell, DueDateCell, PriorityCell, StatusCell } from './cells';
import { cn } from '@/lib/cn';

export interface TaskGridProps {
  tasks: TaskListItem[];
  /** Who a task can be assigned to, per project. */
  assignees: Record<string, { id: string; name: string }[]>;
  canWrite: boolean;
  /** Show which project each task belongs to (cross-project views). */
  showProject?: boolean;
  /** Open a task on its own project's page instead of in a panel here. */
  openInProject?: boolean;
  /** Board is only meaningful within one project. */
  allowBoard?: boolean;
  emptyTitle: string;
  emptyDescription: string;
  emptyAction?: React.ReactNode;
}

/**
 * The one task surface.
 *
 * Previously the same tasks rendered three ways: a read-only table on the
 * dashboard, a different read-only table in a project, and — for anyone with
 * write access — a stack of six-input forms with a Save button per row. Twenty
 * tasks meant a hundred and twenty form controls, no column alignment, and no way
 * to open a task at all.
 *
 * Now permission changes what a cell lets you do, not what the page looks like,
 * and a row opens the task in a panel beside the list.
 */
export function TaskGrid({
  tasks,
  assignees,
  canWrite,
  showProject = false,
  openInProject = false,
  allowBoard = false,
  emptyTitle,
  emptyDescription,
  emptyAction,
}: TaskGridProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  // View is client state: switching List ↔ Board is a way of looking, and used to
  // cost a full server navigation each way.
  const [board, setBoard] = useState(false);
  const [sort, setSort] = useState<{ key: string; direction: 'asc' | 'desc' }>({
    key: 'due',
    direction: 'asc',
  });

  function openTask(taskId: string): void {
    const projectId = tasks.find((task) => task.id === taskId)?.projectId;
    if (openInProject && projectId) {
      // Across projects, a task opens where it lives: its project's tasks, panel open.
      router.push(`/projects/${projectId}/tasks?task=${taskId}`);
      return;
    }
    const next = new URLSearchParams(searchParams.toString());
    next.set('task', taskId);
    router.replace(`${pathname}?${next.toString()}`, { scroll: false });
  }

  const sorted = useMemo(() => {
    const factor = sort.direction === 'asc' ? 1 : -1;
    const value = (task: TaskListItem): string => {
      switch (sort.key) {
        case 'title':
          return task.title.toLowerCase();
        case 'status':
          return String(['todo', 'in_progress', 'blocked', 'done'].indexOf(task.status));
        case 'priority':
          // Rank, not alphabetical — "urgent" must not sort under "low".
          return String(['urgent', 'high', 'medium', 'low'].indexOf(task.priority));
        case 'assignee':
          return (task.assigneeName ?? '￿').toLowerCase();
        case 'project':
          return task.projectName.toLowerCase();
        default:
          // Undated tasks sort last regardless of direction intent.
          return task.dueDate ?? '9999-12-31';
      }
    };
    return [...tasks].sort((a, b) => value(a).localeCompare(value(b)) * factor);
  }, [tasks, sort]);

  const columns: Column<TaskListItem>[] = [
    {
      key: 'title',
      header: 'Task',
      sortable: true,
      mobile: 'primary',
      cell: (task) => <span className="block truncate font-medium">{task.title}</span>,
    },
    ...(showProject
      ? [
          {
            key: 'project',
            header: 'Project',
            sortable: true,
            hideBelow: 'lg' as const,
            cell: (task: TaskListItem) => (
              <Link
                href={`/projects/${task.projectId}/tasks`}
                className="truncate text-ink-muted hover:text-ink hover:underline"
              >
                {task.projectName}
              </Link>
            ),
          },
        ]
      : []),
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      mobile: 'meta',
      width: '9rem',
      cell: (task) => <StatusCell task={task} editable={canWrite} />,
    },
    {
      key: 'priority',
      header: 'Priority',
      sortable: true,
      hideBelow: 'md',
      width: '8rem',
      cell: (task) => <PriorityCell task={task} editable={canWrite} />,
    },
    {
      key: 'assignee',
      header: 'Assignee',
      sortable: true,
      mobile: 'meta',
      width: '11rem',
      cell: (task) => (
        <AssigneeCell task={task} editable={canWrite} assignees={assignees[task.projectId] ?? []} />
      ),
    },
    {
      key: 'due',
      header: 'Due',
      sortable: true,
      mobile: 'meta',
      hideBelow: 'sm',
      width: '8rem',
      cell: (task) => <DueDateCell task={task} editable={canWrite} />,
    },
    {
      key: 'client',
      header: 'Client',
      hideBelow: 'lg',
      width: '4rem',
      cell: (task) => <ClientVisibleCell task={task} editable={canWrite} />,
    },
  ];

  const empty = (
    <EmptyState
      icon={CheckSquare}
      title={emptyTitle}
      description={emptyDescription}
      action={emptyAction}
    />
  );

  return (
    <div className="flex flex-col gap-3">
      {allowBoard ? (
        <div className="flex items-center justify-between gap-2">
          <ViewToggle board={board} onChange={setBoard} />
          <span className="text-meta text-ink-muted">
            {tasks.length} {tasks.length === 1 ? 'task' : 'tasks'}
          </span>
        </div>
      ) : null}

      {board ? (
        tasks.length === 0 ? (
          empty
        ) : (
          <TaskBoard tasks={tasks} canWrite={canWrite} onOpenTask={openTask} />
        )
      ) : (
        <DataGrid
          rows={sorted}
          columns={columns}
          rowKey={(task) => task.id}
          onRowClick={(task) => openTask(task.id)}
          sort={sort}
          onSortChange={setSort}
          empty={empty}
          caption="Tasks, with inline editing for status, priority, assignee, due date and client visibility"
        />
      )}
    </div>
  );
}

function ViewToggle({ board, onChange }: { board: boolean; onChange: (board: boolean) => void }) {
  const tab = 'flex items-center gap-1.5 rounded px-2 py-1 text-ui transition-colors';

  return (
    <div
      role="tablist"
      aria-label="Task view"
      className="flex items-center gap-1 rounded border border-line bg-surface p-0.5"
    >
      <button
        type="button"
        role="tab"
        aria-selected={!board}
        onClick={() => onChange(false)}
        className={cn(tab, !board ? 'bg-surface-sunken font-medium text-ink' : 'text-ink-muted')}
      >
        <Rows3 className="size-3.5" aria-hidden />
        List
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={board}
        onClick={() => onChange(true)}
        className={cn(tab, board ? 'bg-surface-sunken font-medium text-ink' : 'text-ink-muted')}
      >
        <Columns3 className="size-3.5" aria-hidden />
        Board
      </button>
    </div>
  );
}
