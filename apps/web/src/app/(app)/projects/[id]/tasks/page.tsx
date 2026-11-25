import { notFound } from 'next/navigation';
import {
  getMembershipRole,
  getProjectById,
  listProjectAssignees,
  listTasksForProject,
} from '@radiona/db';
import { canAccess } from '@radiona/shared';
import { requireStaff } from '@/lib/guards';
import { CreateTaskForm } from '@/components/tasks/CreateTaskForm';
import { TaskGrid } from '@/components/tasks/TaskGrid';
import { TaskDetailPanel } from '@/components/tasks/TaskDetailPanel';
import { AppPage } from '@/components/ui';

export const dynamic = 'force-dynamic';

export default async function TasksPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ task?: string }>;
}) {
  const actor = await requireStaff();
  const { id } = await params;
  const { task: openTaskId } = await searchParams;

  const project = await getProjectById(id);
  if (!project) notFound();
  const membership = await getMembershipRole(project.id, actor.id);
  if (!canAccess(actor, { type: 'project', orgId: actor.orgId, membership }, 'read')) notFound();

  const canWrite = canAccess(
    actor,
    { type: 'task', orgId: actor.orgId, projectId: project.id, membership, clientVisible: false },
    'write',
  );

  const [tasks, assignees] = await Promise.all([
    listTasksForProject(project.id),
    listProjectAssignees(project.id),
  ]);

  return (
    <AppPage width="full">
      <TaskGrid
        tasks={tasks}
        assignees={assignees}
        canWrite={canWrite}
        allowBoard
        emptyTitle="No tasks yet"
        emptyDescription={
          canWrite
            ? 'Add the first task below. Mark a task client-visible to show it in the portal.'
            : 'Nothing has been assigned on this project yet.'
        }
      />

      {canWrite ? <CreateTaskForm projectId={project.id} /> : null}

      {openTaskId ? (
        <TaskDetailPanel taskId={openTaskId} actor={actor} projectName={project.name} />
      ) : null}
    </AppPage>
  );
}
