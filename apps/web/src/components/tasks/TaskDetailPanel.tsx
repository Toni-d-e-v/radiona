import {
  canUserAccessComment,
  canUserAccessTask,
  getTaskById,
  listComments,
  listProjectAssignees,
  type TaskListItem,
} from '@radiona/db';
import type { Actor } from '@radiona/shared';
import { isOwnerAdmin } from '@/lib/guards';
import { SlideOver } from '@/components/ui';
import { Comments } from '@/components/comments/Comments';
import { TaskDetailFields, TaskDeleteButton } from './TaskDetailFields';

/**
 * Task detail, opened over the list it was clicked from.
 *
 * Server-rendered inside the client `SlideOver` shell so comments and permission
 * checks stay on the server — the panel is a real, linkable view of the task, not
 * a client-side copy of the row.
 */
export async function TaskDetailPanel({
  taskId,
  actor,
  projectName,
}: {
  taskId: string;
  actor: Actor;
  projectName?: string;
}) {
  const task = await getTaskById(taskId);
  // The list already filtered by access, but the id arrives from the URL and must
  // be re-checked on its own terms.
  if (!task) return null;
  if (!(await canUserAccessTask(actor.id, taskId, 'read'))) return null;

  const [canWrite, comments, canComment, assignees] = await Promise.all([
    canUserAccessTask(actor.id, taskId, 'write'),
    listComments('task', taskId),
    canUserAccessComment(actor.id, 'task', taskId, 'write'),
    listProjectAssignees(task.projectId),
  ]);

  const item: TaskListItem = {
    id: task.id,
    projectId: task.projectId,
    projectName: projectName ?? '',
    title: task.title,
    description: task.description,
    status: task.status,
    priority: task.priority,
    assigneeId: task.assigneeId,
    assigneeName: assignees.find((person) => person.id === task.assigneeId)?.name ?? null,
    dueDate: task.dueDate,
    clientVisible: task.clientVisible,
    sortOrder: task.sortOrder,
  };

  return (
    <SlideOver
      param="task"
      title={task.title}
      subtitle={projectName}
      width="lg"
      footer={canWrite ? <TaskDeleteButton taskId={task.id} title={task.title} /> : undefined}
    >
      <div className="flex flex-col gap-6">
        {/* Keyed by task: without it, switching tasks keeps the previous title in the
            field and saves it onto the wrong one. */}
        <TaskDetailFields key={task.id} task={item} assignees={assignees} canWrite={canWrite} />

        <div className="border-t border-line pt-5">
          <Comments
            key={task.id}
            canModerate={isOwnerAdmin(actor)}
            entityType="task"
            entityId={task.id}
            comments={comments}
            currentUserId={actor.id}
            canComment={canComment}
          />
        </div>
      </div>
    </SlideOver>
  );
}
