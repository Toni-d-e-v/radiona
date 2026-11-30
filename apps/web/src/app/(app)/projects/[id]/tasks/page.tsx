import { listProjectAssignees, listTasksForProject } from '@radiona/db';
import { canAccess } from '@radiona/shared';
import { requireProject } from '@/lib/project-access';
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
  const { id } = await params;
  const { task: openTaskId } = await searchParams;
  const { actor, project, membership, grants } = await requireProject(id);

  const canWrite = canAccess(
    actor,
    { type: 'task', orgId: actor.orgId, projectId: project.id, membership, clientVisible: false },
    'write',
  );

  const [allTasks, assignees] = await Promise.all([
    listTasksForProject(project.id),
    listProjectAssignees(project.id),
  ]);

  // A teammate added as a guest sees shared tasks only.
  const tasks = allTasks.filter((task) =>
    canAccess(
      actor,
      {
        type: 'task',
        orgId: actor.orgId,
        projectId: project.id,
        membership,
        grants,
        clientVisible: task.clientVisible,
      },
      'read',
    ),
  );

  return (
    <AppPage width="full">
      <TaskGrid
        tasks={tasks}
        assignees={{ [project.id]: assignees }}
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
