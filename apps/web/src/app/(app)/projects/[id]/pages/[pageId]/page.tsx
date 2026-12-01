import { notFound } from 'next/navigation';
import {
  canUserAccessComment,
  getOrganizationById,
  getPageById,
  getPageSource,
  listComments,
} from '@radiona/db';
import { canAccess } from '@radiona/shared';
import { signCollabToken } from '@radiona/shared/collab';
import { isOwnerAdmin } from '@/lib/guards';
import { requireProject } from '@/lib/project-access';
import { getSignedInUser } from '@/lib/session';
import { PageEditorLoader } from '@/components/editor/PageEditorLoader';
import { DocumentTools } from '@/components/editor/DocumentTools';
import { listMentionCandidates } from '@/lib/mention-candidates';
import { renderSnapshotHtml } from '@/lib/public-page';
import { PageTitle } from '@/components/editor/PageTitle';
import { PageActions } from '@/components/editor/PageActions';
import { Comments } from '@/components/comments/Comments';
import { ShareButton } from '@/components/public/ShareControls';
import { publicPageUrl } from '@/lib/urls';
import { reposForEditor } from '@/server/services/repos';

export const dynamic = 'force-dynamic';

export default async function PageEditorPage({
  params,
}: {
  params: Promise<{ id: string; pageId: string }>;
}) {
  const { id, pageId } = await params;
  const { actor, project, membership, grants, canShare, canSeeTime } = await requireProject(id);

  const page = await getPageById(pageId);
  if (!page || page.projectId !== project.id || page.archivedAt) notFound();

  const pageResource = {
    type: 'page' as const,
    orgId: actor.orgId,
    projectId: project.id,
    membership,
    grants,
    visibility: page.visibility,
    published: page.published,
    authorId: page.createdBy,
  };
  if (!canAccess(actor, pageResource, 'read')) notFound();
  const canWrite = canAccess(actor, pageResource, 'write');

  const secret = process.env.COLLAB_SECRET;
  const canReadCode = canAccess(
    actor,
    { type: 'projectRepo', orgId: actor.orgId, membership, grants },
    'read',
  );
  const [user, org, comments, canComment, source, repos, collabToken] = await Promise.all([
    getSignedInUser(),
    getOrganizationById(actor.orgId),
    listComments('page', page.id),
    canUserAccessComment(actor.id, 'page', page.id, 'write'),
    getPageSource(page.id),
    canWrite && canReadCode ? reposForEditor(project.id) : Promise.resolve([]),
    // Minted with the page, after the write check above, so the editor can connect
    // at once instead of first asking for a token.
    canWrite && secret
      ? signCollabToken({ pageId: page.id, userId: actor.id }, secret)
      : Promise.resolve(''),
  ]);
  const mentionPeople = canWrite
    ? (await listMentionCandidates('page', page.id, actor.id)).map(({ id, name }) => ({ id, name }))
    : [];
  const publicUrl = page.publicSlug ? publicPageUrl(org?.brandDomain, page.publicSlug) : null;

  return (
    <div className="flex min-h-full flex-col">
      {/* Document toolbar — quiet, sits above the canvas. */}
      <div className="sticky top-12 z-10 -mx-gutter -mt-gutter mb-6 flex items-center justify-end gap-2 border-b border-line bg-canvas/85 px-gutter py-2 backdrop-blur">
        <DocumentTools pageId={page.id} title={page.title} canWrite={canWrite} />
        {canWrite ? (
          <PageActions
            pageId={page.id}
            visibility={page.visibility}
            isAuthor={page.createdBy === actor.id}
            canShare={canShare}
            canDelete={canAccess(actor, pageResource, 'delete')}
            shareSlot={
              <ShareButton
                pageId={page.id}
                published={page.published}
                publicUrl={page.published ? publicUrl : null}
                hasPassword={page.publicPasswordHash !== null}
                expiresAt={
                  page.publicExpiresAt ? page.publicExpiresAt.toISOString().slice(0, 10) : null
                }
              />
            }
          />
        ) : null}
      </div>

      {/* The document itself: one column, generous measure, no box. */}
      <div className="mx-auto w-full max-w-[46rem] flex-1 pb-24">
        <PageTitle pageId={page.id} title={page.title} canWrite={canWrite} />
        {source ? (
          <p className="mt-3 rounded-md border border-line bg-surface-raised px-3 py-2 text-meta text-ink-muted">
            Synced from{' '}
            <a
              className="text-accent-ink underline"
              href={`https://github.com/${source.owner}/${source.repo}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              {source.owner}/{source.repo}
            </a>{' '}
            <span className="font-mono">{source.path}</span>. Edits here are replaced on the next
            push; change the file in the repository instead.
          </p>
        ) : null}

        <div className="mt-6">
          {canWrite ? (
            <PageEditorLoader
              pageId={page.id}
              title={page.title}
              people={mentionPeople}
              canWrite={canWrite}
              initialToken={collabToken}
              userName={user?.name ?? 'Anonymous'}
              repos={repos}
              embeds={{
                projectId: project.id,
                invoices: canAccess(actor, { type: 'billing', orgId: actor.orgId }, 'read'),
                time: canSeeTime,
              }}
            />
          ) : (
            // Read only: the live editor needs write access to connect, so show
            // the saved document, as the client portal does.
            <article
              className="prose-radiona"
              dangerouslySetInnerHTML={{
                __html: await renderSnapshotHtml(page.content, page.contentText, {
                  subject: actor,
                  page: { orgId: actor.orgId, projectId: project.id, visibility: page.visibility },
                }),
              }}
            />
          )}
        </div>

        <div className="mt-16 border-t border-line pt-8">
          <Comments
            entityType="page"
            entityId={page.id}
            comments={comments}
            currentUserId={actor.id}
            canComment={canComment}
            canModerate={isOwnerAdmin(actor)}
          />
        </div>
      </div>
    </div>
  );
}
