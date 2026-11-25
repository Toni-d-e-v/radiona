import Link from 'next/link';
import { notFound } from 'next/navigation';
import { FileText, Plus } from 'lucide-react';
import { getMembershipRole, getProjectById, listPagesForProject } from '@radiona/db';
import { canAccess } from '@radiona/shared';
import { requireStaff } from '@/lib/guards';
import { createPageAction } from '@/server/page-actions';
import { ActionForm } from '@/components/ui/ActionForm';
import {
  AppPage,
  Button,
  Card,
  EmptyState,
  PageHeader,
  RelativeDate,
  VisibilityChip,
} from '@/components/ui';

export const dynamic = 'force-dynamic';

/**
 * The project's documents, as a page.
 *
 * The rail carries the live tree for navigation, but a tree in a collapsible
 * sidebar is not somewhere you can survey what exists — this is the view that
 * answers "what have we written for this client, and who can see it". It is also
 * the only document surface that survives a collapsed rail.
 */
export default async function ProjectDocsPage({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requireStaff();
  const { id } = await params;

  const project = await getProjectById(id);
  if (!project) notFound();
  const membership = await getMembershipRole(project.id, actor.id);
  if (!canAccess(actor, { type: 'project', orgId: actor.orgId, membership }, 'read')) notFound();
  const canWrite = canAccess(actor, { type: 'project', orgId: actor.orgId, membership }, 'write');

  const all = await listPagesForProject(project.id);
  const pages = all.filter((page) =>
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

  // Depth from the parent chain, so nesting reads the same as it does in the rail.
  const depthOf = (pageId: string | null, guard = 0): number => {
    if (!pageId || guard > 10) return 0;
    const parent = pages.find((page) => page.id === pageId);
    return parent ? depthOf(parent.parentId, guard + 1) + 1 : 0;
  };

  const newDocument = canWrite ? (
    <ActionForm action={createPageAction}>
      <input type="hidden" name="projectId" value={project.id} />
      <Button type="submit" variant="primary">
        <Plus />
        New document
      </Button>
    </ActionForm>
  ) : null;

  return (
    <AppPage width="prose">
      <PageHeader
        meta={
          <span className="text-ink-muted">
            {pages.length} {pages.length === 1 ? 'document' : 'documents'} you can read
          </span>
        }
        actions={newDocument}
      />

      {pages.length === 0 ? (
        <Card>
          <EmptyState
            icon={FileText}
            title="No documents yet"
            description={
              canWrite
                ? 'Documents are the deliverables clients actually see. Set one to “Client” to share it in the portal.'
                : 'Nothing has been shared with you on this project yet.'
            }
            action={newDocument}
          />
        </Card>
      ) : (
        <Card>
          <ul className="divide-y divide-line">
            {pages.map((page) => (
              <li key={page.id}>
                <Link
                  href={`/projects/${project.id}/pages/${page.id}`}
                  className="flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-surface-sunken"
                  style={{ paddingLeft: `${16 + depthOf(page.parentId) * 16}px` }}
                >
                  {page.icon ? (
                    <span className="shrink-0" aria-hidden>
                      {page.icon}
                    </span>
                  ) : (
                    <FileText className="size-3.5 shrink-0 text-ink-subtle" aria-hidden />
                  )}
                  <span className="min-w-0 flex-1 truncate text-ui text-ink">{page.title}</span>
                  <VisibilityChip visibility={page.visibility} className="shrink-0" />
                  <RelativeDate
                    date={page.updatedAt}
                    className="w-20 shrink-0 text-right text-meta"
                  />
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </AppPage>
  );
}
