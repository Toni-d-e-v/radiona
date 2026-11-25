import { notFound } from 'next/navigation';
import {
  getClientById,
  getMembershipRole,
  getProjectById,
  listPagesForProject,
} from '@radiona/db';
import { canAccess } from '@radiona/shared';
import { requireStaff } from '@/lib/guards';
import { RailDocsSync } from '@/components/shell/RailDocs';
import { SetCrumbs } from '@/components/shell/chrome';
import { TabStrip, type Tab } from '@/components/shell/TabStrip';
import { StatusDot } from '@/components/ui';
import { projectStatusLabel, projectStatusTone } from '@/lib/status';

export const dynamic = 'force-dynamic';

/**
 * The project workspace.
 *
 * The second sidebar is gone: the document tree is published into the rail (which
 * already holds the client → project hierarchy), and the sections became a tab
 * strip. The project name is now the page's heading rather than a line of small
 * text in a sidebar header, and the client is carried by the breadcrumb.
 */
export default async function ProjectLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ id: string }>;
}) {
  const actor = await requireStaff();
  const { id } = await params;

  const project = await getProjectById(id);
  if (!project) notFound();
  const client = await getClientById(project.clientId);
  if (!client || client.orgId !== actor.orgId) notFound();

  const membership = await getMembershipRole(project.id, actor.id);
  if (!canAccess(actor, { type: 'project', orgId: actor.orgId, membership }, 'read')) notFound();
  const canWrite = canAccess(actor, { type: 'project', orgId: actor.orgId, membership }, 'write');

  const allPages = await listPagesForProject(project.id);
  const pages = allPages.filter((page) =>
    canAccess(
      actor,
      {
        type: 'page',
        orgId: actor.orgId,
        projectId: project.id,
        membership,
        visibility: page.visibility,
        published: page.published,
        authorId: page.authorId,
      },
      'read',
    ),
  );

  const base = `/projects/${project.id}`;
  const tabs: Tab[] = [
    { href: base, label: 'Overview', exact: true },
    { href: `${base}/pages`, label: 'Docs', count: pages.length },
    { href: `${base}/tasks`, label: 'Tasks' },
    { href: `${base}/time`, label: 'Time' },
    { href: `${base}/files`, label: 'Files' },
    { href: `${base}/members`, label: 'Team' },
    { href: `${base}/activity`, label: 'Activity' },
  ];

  return (
    <>
      <RailDocsSync projectId={project.id} pages={pages} canWrite={canWrite} />
      <SetCrumbs
        crumbs={[
          { label: 'Clients', href: '/clients' },
          { label: client.name, href: `/clients/${client.id}` },
          { label: project.name },
        ]}
      />

      <div className="flex min-h-full flex-col">
        <div className="mb-[var(--section-gap)] flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="min-w-0 truncate text-h2 text-ink">{project.name}</h1>
            <StatusDot tone={projectStatusTone(project.status)} className="shrink-0 text-meta">
              {projectStatusLabel(project.status)}
            </StatusDot>
          </div>
          <TabStrip tabs={tabs} />
        </div>

        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </>
  );
}
