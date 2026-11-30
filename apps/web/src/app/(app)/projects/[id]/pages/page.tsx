import Link from 'next/link';
import { FileText, Plus, Trash2 } from 'lucide-react';
import { listArchivedPages, listPagesForProject } from '@radiona/db';
import { canAccess } from '@radiona/shared';
import { requireProject } from '@/lib/project-access';
import { createPageAction, deletePageAction, restorePageAction } from '@/server/page-actions';
import { ActionForm } from '@/components/ui/ActionForm';
import { DocsManager } from '@/components/pages/DocsManager';
import { ImportDocumentButton } from '@/components/pages/ImportDocumentButton';
import { AppPage, Button, Card, EmptyState, PageHeader } from '@/components/ui';

export const dynamic = 'force-dynamic';

/**
 * The project's documents, as a page.
 *
 * The rail carries the live tree for navigation, but a tree in a collapsible
 * sidebar is not somewhere you can survey what exists — this is the view that
 * answers "what have we written for this client, and who can see it". It is also
 * the only document surface that survives a collapsed rail.
 */
export default async function ProjectDocsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ archived?: string }>;
}) {
  const { id } = await params;
  const { archived: archivedParam } = await searchParams;
  const { actor, project, membership, grants, canWrite } = await requireProject(id);
  const showArchived = archivedParam === '1' && canWrite;

  const all = showArchived
    ? await listArchivedPages(project.id)
    : await listPagesForProject(project.id);
  const pages = all.filter((page) =>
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
    <AppPage className="max-w-[60rem]">
      <PageHeader
        meta={
          <span className="text-ink-muted">
            {pages.length} {pages.length === 1 ? 'document' : 'documents'} you can read
          </span>
        }
        actions={
          <>
            {canWrite ? (
              <Button asChild variant="ghost">
                <Link href={showArchived ? `/projects/${project.id}/pages` : '?archived=1'}>
                  {showArchived ? 'Active documents' : 'Archived'}
                </Link>
              </Button>
            ) : null}
            {canWrite && !showArchived ? <ImportDocumentButton projectId={project.id} /> : null}
            {newDocument}
          </>
        }
      />

      {pages.length === 0 ? (
        <Card>
          <EmptyState
            icon={FileText}
            title={showArchived ? 'Nothing archived' : 'No documents yet'}
            description={
              canWrite
                ? 'Documents are the deliverables clients actually see. Set one to “Client” to share it in the portal.'
                : 'Nothing has been shared with you on this project yet.'
            }
            action={newDocument}
          />
        </Card>
      ) : showArchived ? (
        <Card>
          <ul className="divide-y divide-line">
            {pages.map((page) => (
              <li key={page.id}>
                <div className="flex items-center gap-3 px-4 py-2">
                  <span className="min-w-0 flex-1 truncate text-ui text-ink">{page.title}</span>
                  <ActionForm action={restorePageAction}>
                    <input type="hidden" name="pageId" value={page.id} />
                    <Button type="submit" size="sm">
                      Restore
                    </Button>
                  </ActionForm>
                  {canAccess(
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
                    'delete',
                  ) ? (
                    <ActionForm
                      action={deletePageAction}
                      confirm={{
                        title: `Delete ${page.title}?`,
                        body: 'The document, anything archived under it, its comments and its images are removed for good.',
                        confirmLabel: 'Delete document',
                      }}
                    >
                      <input type="hidden" name="pageId" value={page.id} />
                      <Button type="submit" size="sm" variant="ghost" className="text-danger">
                        <Trash2 />
                        Delete
                      </Button>
                    </ActionForm>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        </Card>
      ) : (
        <DocsManager projectId={project.id} pages={pages} canWrite={canWrite} />
      )}
    </AppPage>
  );
}
