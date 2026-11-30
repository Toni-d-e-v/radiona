import {
  listAssigneesByProject,
  listTasksForActor,
  listOrgStaff,
  type TaskStatus,
} from '@radiona/db';
import { requireStaff } from '@/lib/guards';
import { TaskGrid } from '@/components/tasks/TaskGrid';
import { TaskDetailPanel } from '@/components/tasks/TaskDetailPanel';
import { AppPage, FilterBar, FilterSelect, PageHeader } from '@/components/ui';
import { taskStatusLabel } from '@/lib/status';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'My work' };

const STATUSES: TaskStatus[] = ['todo', 'in_progress', 'blocked', 'done'];

/**
 * My work — everything assigned to me across every project I can reach, plus a
 * team view for anyone who needs it.
 *
 * This was "All tasks": a read-only table of every task in the workspace whose
 * filters sat behind an Apply button, and whose task titles linked to the
 * *project's* task list rather than the task. Defaulting to the signed-in user
 * makes it a daily surface rather than a report.
 */
export default async function MyWorkPage({
  searchParams,
}: {
  searchParams: Promise<{
    status?: string;
    project?: string;
    assignee?: string;
    task?: string;
    due?: string;
  }>;
}) {
  const actor = await requireStaff();
  const sp = await searchParams;

  // "me" is the default lens; an explicit `assignee=all` opens it to the team.
  const assigneeParam = sp.assignee ?? 'me';
  const assigneeId =
    assigneeParam === 'all' ? undefined : assigneeParam === 'me' ? actor.id : assigneeParam;

  const status = STATUSES.find((candidate) => candidate === sp.status);

  const overdueOn = sp.due === 'overdue' ? new Date().toISOString().slice(0, 10) : undefined;

  // Filtering happens in SQL — the previous version loaded every accessible task
  // and filtered the array in memory.
  const [tasks, allForOptions, staff] = await Promise.all([
    listTasksForActor(actor, { status, assigneeId, projectId: sp.project, overdueOn }),
    listTasksForActor(actor),
    listOrgStaff(actor.orgId),
  ]);

  const projectOptions = [
    ...new Map(
      allForOptions.map((task) => [
        task.projectId,
        { value: task.projectId, label: task.projectName },
      ]),
    ).values(),
  ];

  const assignees = await listAssigneesByProject([...new Set(tasks.map((task) => task.projectId))]);

  return (
    <AppPage width="full">
      <PageHeader
        title="My work"
        meta={
          <span className="text-ink-muted">
            {assigneeParam === 'me'
              ? 'Tasks assigned to you, across every project you can access.'
              : 'Tasks across every project you can access.'}
          </span>
        }
      />

      <FilterBar
        params={['status', 'project', 'assignee', 'due']}
        resultCount={tasks.length}
        totalCount={allForOptions.length}
      >
        <FilterSelect
          label="Assignee"
          param="assignee"
          anyLabel="Me"
          options={[
            { value: 'all', label: 'Anyone' },
            ...staff.map((person) => ({ value: person.id, label: person.name })),
          ]}
        />
        <FilterSelect
          label="Status"
          param="status"
          options={STATUSES.map((value) => ({ value, label: taskStatusLabel(value) }))}
        />
        <FilterSelect label="Due" param="due" options={[{ value: 'overdue', label: 'Overdue' }]} />
        <FilterSelect label="Project" param="project" options={projectOptions} />
      </FilterBar>

      <TaskGrid
        tasks={tasks}
        assignees={assignees}
        canWrite
        showProject
        openInProject
        emptyTitle={allForOptions.length === 0 ? 'No tasks yet' : 'Nothing matches those filters'}
        emptyDescription={
          allForOptions.length === 0
            ? 'Tasks you create on any project show up here.'
            : 'Try widening or clearing the filters.'
        }
      />

      {sp.task ? <TaskDetailPanel taskId={sp.task} actor={actor} /> : null}
    </AppPage>
  );
}
