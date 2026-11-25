import { notFound } from 'next/navigation';
import {
  canUserAccessComment,
  getMembershipRole,
  getOrganizationById,
  getPageById,
  getProjectById,
  listComments,
} from '@radiona/db';
import { canAccess } from '@radiona/shared';
import { auth } from '@/auth';
import { requireStaff } from '@/lib/guards';
import { PageEditorLoader } from '@/components/editor/PageEditorLoader';
import { PageTitle } from '@/components/editor/PageTitle';
import { PageActions } from '@/components/editor/PageActions';
import { Comments } from '@/components/comments/Comments';
import { ShareButton } from '@/components/public/ShareControls';
import { publicPageUrl } from '@/lib/urls';

export const dynamic = 'force-dynamic';

export default async function PageEditorPage({
  params,
}: {
  params: Promise<{ id: string; pageId: string }>;
}) {
  const actor = await requireStaff();
  const { id, pageId } = await params;

  const page = await getPageById(pageId);
  if (!page || page.projectId !== id) notFound();
  const project = await getProjectById(page.projectId);
  if (!project) notFound();

  const membership = await getMembershipRole(project.id, actor.id);
  const pageResource = {
    type: 'page' as const,
    orgId: actor.orgId,
    projectId: project.id,
    membership,
    visibility: page.visibility,
    published: page.published,
    authorId: page.createdBy,
  };
  if (!canAccess(actor, pageResource, 'read')) notFound();
  const canWrite = canAccess(actor, pageResource, 'write');

  const [session, org, comments, canComment] = await Promise.all([
    auth(),
    getOrganizationById(actor.orgId),
    listComments('page', page.id),
    canUserAccessComment(actor.id, 'page', page.id, 'write'),
  ]);
  const publicUrl = page.publicSlug ? publicPageUrl(org?.brandDomain, page.publicSlug) : null;

  return (
    <div className="flex min-h-full flex-col">
      {/* Document toolbar — quiet, sits above the canvas. */}
      <div className="sticky top-12 z-10 -mx-gutter -mt-gutter mb-6 flex items-center justify-end gap-2 border-b border-line bg-canvas/85 px-gutter py-2 backdrop-blur">
        {canWrite ? (
          <PageActions
            pageId={page.id}
            visibility={page.visibility}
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

        <div className="mt-6">
          <PageEditorLoader
            pageId={page.id}
            canWrite={canWrite}
            userName={session?.user?.name ?? 'Anonymous'}
          />
        </div>

        <div className="mt-16 border-t border-line pt-8">
          <Comments
            entityType="page"
            entityId={page.id}
            projectId={project.id}
            comments={comments}
            currentUserId={actor.id}
            canComment={canComment}
          />
        </div>
      </div>
    </div>
  );
}
