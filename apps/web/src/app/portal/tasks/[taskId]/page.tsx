import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  canUserAccessComment,
  canUserAccessTask,
  getClientById,
  getProjectById,
  getTaskById,
  listComments,
} from '@radiona/db';
import { Comments } from '@/components/comments/Comments';
import { Badge, RelativeDate } from '@/components/ui';
import { requireClient } from '@/lib/guards';
import { taskStatusLabel, taskStatusTone } from '@/lib/status';

export const dynamic = 'force-dynamic';

/** Read-only task view for guests, with the comments they are allowed to write. */
export default async function PortalTaskPage({ params }: { params: Promise<{ taskId: string }> }) {
  const actor = await requireClient();
  const { taskId } = await params;

  const task = await getTaskById(taskId);
  if (!task || !(await canUserAccessTask(actor.id, taskId, 'read'))) notFound();
  const project = await getProjectById(task.projectId);
  const client = project ? await getClientById(project.clientId) : undefined;
  if (!project || !client || client.archivedAt) notFound();

  const [comments, canComment] = await Promise.all([
    listComments('task', task.id),
    canUserAccessComment(actor.id, 'task', task.id, 'write'),
  ]);

  return (
    <article className="flex flex-col gap-6">
      <div>
        <Link
          href={`/portal/projects/${project.id}`}
          className="text-sm text-ink-muted hover:text-ink hover:underline"
        >
          ← {project.name}
        </Link>
        <h1 className="mt-2 font-display text-3xl font-semibold leading-tight tracking-tight text-ink">
          {task.title}
        </h1>
        <p className="mt-3 flex items-center gap-3 text-sm text-ink-muted">
          <Badge tone={taskStatusTone(task.status)}>{taskStatusLabel(task.status)}</Badge>
          {task.dueDate ? (
            <span>
              Due <RelativeDate date={task.dueDate} due={task.status !== 'done'} />
            </span>
          ) : null}
        </p>
      </div>
      {task.description ? <p className="whitespace-pre-wrap text-ink">{task.description}</p> : null}
      <div className="border-t border-line pt-6">
        <Comments
          entityType="task"
          entityId={task.id}
          comments={comments}
          currentUserId={actor.id}
          canComment={canComment}
        />
      </div>
    </article>
  );
}
