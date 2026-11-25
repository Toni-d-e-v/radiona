import Link from 'next/link';
import { Building2, CheckSquare, Clock, FolderOpen } from 'lucide-react';
import { listClientsForActor, listProjectsForActor, listTasksForActor } from '@radiona/db';
import { canAccess } from '@radiona/shared';
import { requireStaff, isOwnerAdmin } from '@/lib/guards';
import { InviteUserForm } from '@/components/auth/forms';
import {
  AppPage,
  Badge,
  Card,
  CardBody,
  CardHeader,
  CardTitle,
  EmptyState,
  Metric,
  PageHeader,
  RelativeDate,
  Section,
  StatusDot,
} from '@/components/ui';
import {
  projectStatusLabel,
  projectStatusTone,
  taskStatusLabel,
  taskStatusTone,
} from '@/lib/status';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Home' };

export default async function HomePage() {
  const actor = await requireStaff();
  const [clients, projects, myTasks] = await Promise.all([
    listClientsForActor(actor),
    listProjectsForActor(actor),
    listTasksForActor(actor, { assigneeId: actor.id }),
  ]);

  const today = new Date().toISOString().slice(0, 10);
  const open = myTasks.filter((task) => task.status !== 'done');
  const overdue = open.filter((task) => task.dueDate && task.dueDate < today);
  const dueSoon = open
    .filter((task) => task.dueDate && task.dueDate >= today)
    .sort((a, b) => (a.dueDate ?? '').localeCompare(b.dueDate ?? ''));
  const activeProjects = projects.filter((project) => project.status === 'active');

  return (
    <AppPage>
      <PageHeader
        title="Home"
        meta={
          <span className="text-ink-muted">
            {isOwnerAdmin(actor)
              ? 'Every client and project in your workspace.'
              : 'The projects you’re a member of.'}
          </span>
        }
      />

      {/* What needs me, before what exists. */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Metric
          href="/dashboard/tasks"
          icon={CheckSquare}
          label="Assigned to me"
          value={String(open.length)}
          detail={open.length === 0 ? 'Nothing open' : 'Open tasks'}
        />
        <Metric
          href="/dashboard/tasks?status=todo"
          icon={Clock}
          label="Overdue"
          value={String(overdue.length)}
          tone={overdue.length > 0 ? 'alert' : 'default'}
          detail={overdue.length === 0 ? 'All on time' : 'Past their due date'}
        />
        <Metric
          href="/clients"
          icon={FolderOpen}
          label="Active projects"
          value={String(activeProjects.length)}
          detail={`${projects.length} in total`}
        />
        <Metric
          href="/clients"
          icon={Building2}
          label="Clients"
          value={String(clients.length)}
          detail={clients.length === 0 ? 'None yet' : 'In your workspace'}
        />
      </div>

      <Section title="My next tasks">
        {open.length === 0 ? (
          <Card className="px-4 py-3 text-ui text-ink-muted">
            Nothing assigned to you right now.
          </Card>
        ) : (
          <Card>
            <ul className="divide-y divide-line">
              {[...overdue, ...dueSoon, ...open.filter((task) => !task.dueDate)]
                .slice(0, 7)
                .map((task) => (
                  <li key={task.id}>
                    <Link
                      href={`/projects/${task.projectId}/tasks?task=${task.id}`}
                      className="flex items-center justify-between gap-3 px-4 py-2 text-ui transition-colors hover:bg-surface-sunken"
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-ink">{task.title}</span>
                        <span className="block truncate text-meta text-ink-muted">
                          {task.projectName}
                        </span>
                      </span>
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
        title="Projects"
        action={
          projects.length > 0 ? (
            <Link href="/clients" className="text-meta text-accent hover:underline">
              All clients
            </Link>
          ) : null
        }
      >
        {projects.length === 0 ? (
          <Card>
            <EmptyState
              icon={FolderOpen}
              title="No projects yet"
              description="Create a client, then add a project under it — the + beside Clients in the sidebar does both."
            />
          </Card>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {projects.slice(0, 6).map((project) => (
              <li key={project.id}>
                <Link
                  href={`/projects/${project.id}`}
                  className="flex h-full flex-col gap-1 rounded-lg border border-line bg-surface p-3 transition-colors hover:border-line-strong hover:bg-surface-sunken"
                >
                  <span className="truncate font-medium text-ink">{project.name}</span>
                  <span className="truncate text-meta text-ink-muted">{project.clientName}</span>
                  <StatusDot
                    tone={projectStatusTone(project.status)}
                    className="mt-2 text-[0.6875rem]"
                  >
                    {projectStatusLabel(project.status)}
                  </StatusDot>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Section>

      {/* TODO(wave 5): moves to Settings → Members, which does not exist yet. */}
      {canAccess(actor, { type: 'org', orgId: actor.orgId }, 'write') ? (
        <Card>
          <CardHeader>
            <CardTitle>Invite a teammate</CardTitle>
          </CardHeader>
          <CardBody>
            <InviteUserForm />
          </CardBody>
        </Card>
      ) : null}
    </AppPage>
  );
}
