'use client';

import { useEffect, useOptimistic, useState } from 'react';
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import type { TaskListItem, TaskStatus } from '@radiona/db';
import { reorderTaskAction } from '@/server/task-actions';
import { Avatar, Badge, VisibilityChip } from '@/components/ui';
import { useAction, formDataOf } from '@/lib/use-action';
import { taskPriorityLabel, taskPriorityTone, taskStatusLabel } from '@/lib/status';
import { RelativeDate } from '@/components/ui/RelativeDate';
import { cn } from '@/lib/cn';

const COLUMNS: TaskStatus[] = ['todo', 'in_progress', 'blocked', 'done'];

interface Move {
  taskId: string;
  status: TaskStatus;
  beforeTaskId: string | null;
  [key: string]: string | null;
}

/** Apply a move to a task list locally, mirroring what `reorderTask` will do. */
function applyMove(tasks: TaskListItem[], move: Move): TaskListItem[] {
  const moving = tasks.find((task) => task.id === move.taskId);
  if (!moving) return tasks;

  const rest = tasks.filter((task) => task.id !== move.taskId);
  const moved = { ...moving, status: move.status };
  const at = move.beforeTaskId ? rest.findIndex((task) => task.id === move.beforeTaskId) : -1;
  if (at < 0) {
    // End of the destination column: insert after its last member.
    const lastIndex = rest.reduce(
      (found, task, index) => (task.status === move.status ? index : found),
      -1,
    );
    rest.splice(lastIndex + 1, 0, moved);
  } else {
    rest.splice(at, 0, moved);
  }
  return rest;
}

/**
 * Board with optimistic drag & drop.
 *
 * The card moves the instant it is dropped and stays there; the write happens
 * behind it and only a rejection moves it back (with a toast saying why). The
 * previous implementation awaited the server and then refreshed the whole route,
 * so every drag visibly snapped back before re-rendering.
 */
export function TaskBoard({
  tasks,
  canWrite,
  onOpenTask,
}: {
  tasks: TaskListItem[];
  canWrite: boolean;
  onOpenTask?: (taskId: string) => void;
}) {
  const { run } = useAction();
  const [activeId, setActiveId] = useState<string | null>(null);
  // Moves confirmed locally but not yet reflected in the server props.
  const [pendingMoves, setPendingMoves] = useState<Move[]>([]);
  const [board, addMove] = useOptimistic(tasks, (current, move: Move) => applyMove(current, move));

  // Once the server props catch up, drop the local overlay.
  useEffect(() => {
    if (pendingMoves.length > 0) setPendingMoves([]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tasks]);

  const view = pendingMoves.reduce(applyMove, board);
  const active = view.find((task) => task.id === activeId) ?? null;

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor),
  );

  async function onDragEnd(event: DragEndEvent): Promise<void> {
    setActiveId(null);
    const over = event.over ? String(event.over.id) : null;
    const taskId = String(event.active.id);
    if (!over || !canWrite) return;

    const [zone, target] = over.split(':');
    const task = view.find((item) => item.id === taskId);
    if (!task) return;

    // Dropping on a card inserts above it; dropping on the column appends.
    let status: TaskStatus;
    let beforeTaskId: string | null = null;
    if (zone === 'card' && target) {
      if (target === taskId) return;
      const targetTask = view.find((item) => item.id === target);
      if (!targetTask) return;
      status = targetTask.status;
      beforeTaskId = targetTask.id;
    } else {
      status = target as TaskStatus;
    }

    const move: Move = { taskId, status, beforeTaskId };
    const unchanged =
      task.status === status &&
      beforeTaskId === null &&
      view.filter((item) => item.status === status).at(-1)?.id === taskId;
    if (unchanged) return;

    setPendingMoves((current) => [...current, move]);
    addMove(move);

    const ok = await run(() => reorderTaskAction(formDataOf(move)), { successMessage: null });
    if (!ok) setPendingMoves((current) => current.filter((item) => item !== move));
  }

  return (
    <DndContext
      sensors={sensors}
      accessibility={{
        announcements: {
          onDragStart: ({ active }) => `Picked up ${active.id}. Use arrow keys to move.`,
          onDragOver: ({ over }) => (over ? `Over ${String(over.id).split(':')[1]}.` : ''),
          onDragEnd: ({ over }) =>
            over ? `Dropped in ${String(over.id).split(':')[1]}.` : 'Move cancelled.',
          onDragCancel: () => 'Move cancelled.',
        },
      }}
      onDragStart={(event: DragStartEvent) => setActiveId(String(event.active.id))}
      onDragEnd={onDragEnd}
      onDragCancel={() => setActiveId(null)}
    >
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {COLUMNS.map((status) => {
          const items = view.filter((task) => task.status === status);
          return (
            <Column key={status} status={status} count={items.length}>
              {items.map((task) => (
                <DraggableTask
                  key={task.id}
                  task={task}
                  canWrite={canWrite}
                  onOpen={onOpenTask}
                  dragging={activeId === task.id}
                />
              ))}
              {items.length === 0 ? (
                <p className="px-1 py-2 text-meta text-ink-subtle">Nothing here</p>
              ) : null}
            </Column>
          );
        })}
      </div>

      <DragOverlay dropAnimation={null}>
        {active ? <TaskCard task={active} lifted /> : null}
      </DragOverlay>
    </DndContext>
  );
}

function Column({
  status,
  count,
  children,
}: {
  status: TaskStatus;
  count: number;
  children: React.ReactNode;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: `column:${status}` });

  return (
    <section
      ref={setNodeRef}
      aria-label={taskStatusLabel(status)}
      className={cn(
        'flex min-h-40 flex-col gap-2 rounded-lg border p-2 transition-colors',
        isOver ? 'border-accent bg-accent-weak/40' : 'border-line bg-surface-sunken/50',
      )}
    >
      <h3 className="flex items-center justify-between px-1 text-label uppercase text-ink-subtle">
        {taskStatusLabel(status)}
        <span className="tabular">{count}</span>
      </h3>
      {children}
    </section>
  );
}

function DraggableTask({
  task,
  canWrite,
  dragging,
  onOpen,
}: {
  task: TaskListItem;
  canWrite: boolean;
  dragging: boolean;
  onOpen?: (taskId: string) => void;
}) {
  const drag = useDraggable({ id: task.id, disabled: !canWrite });
  const drop = useDroppable({ id: `card:${task.id}`, disabled: !canWrite });

  return (
    <div ref={drop.setNodeRef} className="relative">
      <div
        aria-hidden
        className={cn(
          'absolute inset-x-0 -top-1 z-10 h-1 rounded-full',
          drop.isOver && !dragging && 'bg-accent',
        )}
      />
      <div
        ref={drag.setNodeRef}
        {...drag.listeners}
        {...drag.attributes}
        className={cn(
          'rounded outline-none',
          canWrite && 'cursor-grab active:cursor-grabbing',
          dragging && 'opacity-40',
        )}
      >
        <TaskCard task={task} onOpen={onOpen} />
      </div>
    </div>
  );
}

function TaskCard({
  task,
  lifted,
  onOpen,
}: {
  task: TaskListItem;
  lifted?: boolean;
  onOpen?: (taskId: string) => void;
}) {
  return (
    <article
      className={cn(
        'rounded border border-line bg-surface p-2.5 transition-colors',
        lifted ? 'shadow-pop' : 'hover:border-line-strong',
      )}
    >
      {onOpen ? (
        <button
          type="button"
          // Pointer events are owned by the drag sensor, so the card opens on a
          // deliberate click that never became a drag.
          onClick={() => onOpen(task.id)}
          className="block w-full truncate text-left text-ui font-medium text-ink hover:text-accent"
        >
          {task.title}
        </button>
      ) : (
        <p className="truncate text-ui font-medium text-ink">{task.title}</p>
      )}

      <div className="mt-2 flex flex-wrap items-center gap-2">
        {task.priority !== 'medium' && task.priority !== 'low' ? (
          <Badge tone={taskPriorityTone(task.priority)}>{taskPriorityLabel(task.priority)}</Badge>
        ) : null}
        {task.clientVisible ? <VisibilityChip visibility="client" compact /> : null}
        {task.dueDate ? <RelativeDate date={task.dueDate} due /> : null}
        <span className="ml-auto shrink-0">
          <Avatar name={task.assigneeName} size="sm" />
        </span>
      </div>
    </article>
  );
}
