import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Download, FileText } from 'lucide-react';
import {
  getClientById,
  getMembershipRole,
  getProjectById,
  listAttachments,
  listPagesForProject,
  listTasksForProject,
} from '@radiona/db';
import { canAccess } from '@radiona/shared';
import { requireClient } from '@/lib/guards';
import { taskStatusLabel, taskStatusTone } from '@/lib/status';
import { Badge } from '@/components/ui';

export const dynamic = 'force-dynamic';

export default async function PortalProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requireClient();
  const { id } = await params;

  const project = await getProjectById(id);
  if (!project) notFound();
  const client = await getClientById(project.clientId);
  if (!client || client.orgId !== actor.orgId || client.archivedAt) notFound();

  // Must be a client guest OF THIS project — blocks other clients' projects.
  const membership = await getMembershipRole(project.id, actor.id);
  if (membership !== 'client_guest') notFound();

  const [allPages, allTasks, allFiles] = await Promise.all([
    listPagesForProject(project.id),
    listTasksForProject(project.id),
    listAttachments(project.id),
  ]);

  // Only client/public pages and client-visible tasks survive canAccess.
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
  const tasks = allTasks.filter((task) =>
    canAccess(
      actor,
      {
        type: 'task',
        orgId: actor.orgId,
        projectId: project.id,
        membership,
        clientVisible: task.clientVisible,
      },
      'read',
    ),
  );

  const files = allFiles.filter((file) =>
    canAccess(
      actor,
      {
        type: 'attachment',
        orgId: actor.orgId,
        projectId: project.id,
        membership,
        clientVisible: file.clientVisible,
      },
      'read',
    ),
  );

  return (
    <div className="flex flex-col gap-10">
      <div>
        <Link href="/portal" className="text-sm text-ink-muted hover:text-ink hover:underline">
          ← Your projects
        </Link>
        <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-ink">
          {project.name}
        </h1>
      </div>

      <section className="flex flex-col gap-3">
        <h2 className="text-xs font-semibold uppercase tracking-[0.08em] text-ink-subtle">
          Documents
        </h2>
        {pages.length === 0 ? (
          <p className="text-sm text-ink-muted">Nothing shared with you yet.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">
            {pages.map((page) => (
              <li key={page.id}>
                <Link
                  href={`/portal/pages/${page.id}`}
                  className="flex items-center gap-3 px-5 py-3.5 text-sm transition-colors hover:bg-surface-sunken"
                >
                  <FileText className="size-4 shrink-0 text-ink-subtle" />
                  <span className="truncate text-ink">{page.title}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-xs font-semibold uppercase tracking-[0.08em] text-ink-subtle">Tasks</h2>
        {tasks.length === 0 ? (
          <p className="text-sm text-ink-muted">No tasks shared with you.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">
            {tasks.map((task) => (
              <li key={task.id}>
                <Link
                  href={`/portal/tasks/${task.id}`}
                  className="flex items-center justify-between gap-4 px-5 py-3.5 text-sm transition-colors hover:bg-surface-sunken"
                >
                  <span className="min-w-0 truncate text-ink">{task.title}</span>
                  <Badge tone={taskStatusTone(task.status)}>{taskStatusLabel(task.status)}</Badge>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {files.length > 0 ? (
        <section className="flex flex-col gap-3">
          <h2 className="text-xs font-semibold uppercase tracking-[0.08em] text-ink-subtle">
            Files
          </h2>
          <ul className="flex flex-col divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">
            {files.map((file) => (
              <li key={file.id}>
                <a
                  href={`/api/files/${file.id}`}
                  className="flex items-center gap-3 px-5 py-3.5 text-sm transition-colors hover:bg-surface-sunken"
                >
                  <Download className="size-4 shrink-0 text-ink-subtle" />
                  <span className="truncate text-ink">{file.filename}</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
