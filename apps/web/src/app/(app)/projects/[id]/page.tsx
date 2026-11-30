import Link from 'next/link';
import { CheckSquare, Clock, FileText, MoreHorizontal, Trash2, Users } from 'lucide-react';
import {
  getOrganizationById,
  listPagesForProject,
  listProjectActivity,
  listProjectMembers,
  listTasksForProject,
  listTimeEntries,
} from '@radiona/db';
import { canAccess } from '@radiona/shared';
import { isOwnerAdmin } from '@/lib/guards';
import { requireProject } from '@/lib/project-access';
import { EditProjectButton } from '@/components/workspace/forms';
import { deleteProjectAction } from '@/server/workspace-actions';
import { SaveTemplateButton } from '@/components/templates/forms';
import {
  ActionMenuItem,
  AppPage,
  Avatar,
  Badge,
  Button,
  Card,
  DurationText,
  Menu,
  Metric,
  PageHeader,
  RelativeDate,
  Section,
} from '@/components/ui';
import { activityText, roleLabel, taskStatusLabel, taskStatusTone } from '@/lib/status';

export const dynamic = 'force-dynamic';

const money = (cents: number | null): string | null => (cents ? (cents / 100).toFixed(2) : null);

export default async function ProjectOverviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { actor, project, membership, grants, canWrite, canSeeTime } = await requireProject(id);

  const canBill = canAccess(actor, { type: 'billing', orgId: actor.orgId }, 'write');
  const [members, allTasks, pages, entries, activity, org] = await Promise.all([
    listProjectMembers(project.id),
    listTasksForProject(project.id),
    listPagesForProject(project.id),
    // Guests of a project see neither its time nor its internal activity.
    canWrite ? listTimeEntries(project.id, canSeeTime ? undefined : actor.id) : [],
    canWrite ? listProjectActivity(project.id) : [],
    canBill ? getOrganizationById(actor.orgId) : undefined,
  ]);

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
  const readablePages = pages.filter((page) =>
    canAccess(
      actor,
      {
        type: 'page',
        orgId: actor.orgId,
        projectId: project.id,
        membership,
        grants,
        visibility: page.visibility,
        published: page.published,
        authorId: page.authorId,
      },
      'read',
    ),
  );

  const latestPage = [...readablePages].sort(
    (a, b) => b.updatedAt.getTime() - a.updatedAt.getTime(),
  )[0];

  const open = tasks.filter((task) => task.status !== 'done');
  const done = tasks.length - open.length;
  const trackedMinutes = entries.reduce((sum, entry) => sum + entry.minutes, 0);
  const unbilledMinutes = entries
    .filter((entry) => entry.billable && !entry.invoiced)
    .reduce((sum, entry) => sum + entry.minutes, 0);
  const guests = members.filter((member) => member.role === 'client_guest').length;
  const base = `/projects/${project.id}`;

  return (
    <AppPage>
      {/* The project name is the layout's H1 — this header carries the
          description and the section's own actions. */}
      <PageHeader
        meta={
          <span className="text-ink-muted">{project.description || 'No description yet.'}</span>
        }
        actions={
          <>
            {canWrite ? (
              <EditProjectButton
                project={{
                  id: project.id,
                  name: project.name,
                  description: project.description,
                  status: project.status,
                  rate: canBill
                    ? {
                        value: money(project.rateCents) ?? '',
                        fallback: money(org?.defaultRateCents ?? null),
                      }
                    : undefined,
                }}
              />
            ) : null}
            {isOwnerAdmin(actor) ? <SaveTemplateButton projectId={project.id} /> : null}
            {isOwnerAdmin(actor) ? (
              <Menu
                trigger={
                  <Button type="button" variant="ghost" aria-label="More project actions">
                    <MoreHorizontal />
                  </Button>
                }
              >
                <ActionMenuItem
                  action={deleteProjectAction}
                  fields={{ projectId: project.id }}
                  className="text-danger"
                  confirm={{
                    title: `Delete ${project.name}?`,
                    body: 'Its documents, tasks, comments, files and tracked time are removed for good. Invoices stay. To keep everything but hide it, set the status to Archived instead.',
                    confirmLabel: 'Delete project',
                    typeToConfirm: project.name,
                  }}
                >
                  <Trash2 />
                  Delete project
                </ActionMenuItem>
              </Menu>
            ) : null}
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Metric
          href={`${base}/tasks`}
          icon={CheckSquare}
          label="Open tasks"
          value={String(open.length)}
          detail={tasks.length > 0 ? `${done} of ${tasks.length} done` : 'No tasks yet'}
        />
        <Metric
          href={`${base}/pages`}
          icon={FileText}
          label="Documents"
          value={String(readablePages.length)}
          detail={latestPage ? `Latest: ${latestPage.title}` : 'None yet'}
        />
        <Metric
          href={`${base}/time`}
          icon={Clock}
          label="Time tracked"
          value={<DurationText minutes={trackedMinutes} />}
          detail={
            unbilledMinutes > 0 ? (
              <>
                <DurationText minutes={unbilledMinutes} /> unbilled
              </>
            ) : (
              'Nothing unbilled'
            )
          }
        />
        <Metric
          href={`${base}/members`}
          icon={Users}
          label="Team"
          value={String(members.length)}
          detail={guests === 1 ? '1 client guest' : `${guests} client guests`}
        />
      </div>

      <div className="grid grid-cols-1 gap-[var(--section-gap)] lg:grid-cols-2">
        <Section
          title="Open tasks"
          action={
            <Link href={`${base}/tasks`} className="text-meta text-accent-ink hover:underline">
              View all
            </Link>
          }
        >
          {open.length === 0 ? (
            <Card className="px-4 py-3 text-ui text-ink-muted">Nothing open.</Card>
          ) : (
            <Card>
              <ul className="divide-y divide-line">
                {open.slice(0, 6).map((task) => (
                  <li key={task.id}>
                    <Link
                      href={`${base}/tasks?task=${task.id}`}
                      className="flex items-center justify-between gap-3 px-4 py-2 text-ui transition-colors hover:bg-surface-sunken"
                    >
                      <span className="min-w-0 truncate text-ink">{task.title}</span>
                      <span className="flex shrink-0 items-center gap-2">
                        {task.dueDate ? <RelativeDate date={task.dueDate} due /> : null}
                        <Badge tone={taskStatusTone(task.status)}>
                          {taskStatusLabel(task.status)}
                        </Badge>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </Section>

        <Section
          title="Team"
          action={
            <Link href={`${base}/members`} className="text-meta text-accent-ink hover:underline">
              Manage
            </Link>
          }
        >
          <Card>
            <ul className="divide-y divide-line">
              {members.map((member) => (
                <li
                  key={member.userId}
                  className="flex items-center justify-between gap-3 px-4 py-2 text-ui"
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <Avatar name={member.name} src={member.avatarUrl} size="md" />
                    <span className="min-w-0 truncate text-ink">
                      {member.name}
                      {member.title ? (
                        <span className="ml-1.5 text-meta text-ink-muted">{member.title}</span>
                      ) : null}
                    </span>
                  </span>
                  <Badge tone={member.role === 'client_guest' ? 'accent' : 'neutral'}>
                    {roleLabel(member.role)}
                  </Badge>
                </li>
              ))}
            </ul>
          </Card>
        </Section>
      </div>

      <Section title="Recent activity">
        {activity.length === 0 ? (
          <p className="text-ui text-ink-muted">Nothing has happened here yet.</p>
        ) : (
          <ul className="flex flex-col gap-1.5">
            {activity.slice(0, 8).map((item) => (
              <li key={item.id} className="flex items-baseline gap-2 text-ui text-ink-muted">
                <span className="text-ink">{item.actorName ?? 'Someone'}</span>
                <span>{activityText(item.action, item.entityType)}</span>
                <RelativeDate date={item.createdAt} className="ml-auto shrink-0 text-meta" />
              </li>
            ))}
          </ul>
        )}
      </Section>
    </AppPage>
  );
}
