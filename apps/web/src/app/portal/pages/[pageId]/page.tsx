import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  canUserAccessComment,
  getClientById,
  getMembershipRole,
  getPageById,
  getProjectById,
  listComments,
} from '@radiona/db';
import { canAccess } from '@radiona/shared';
import { Comments } from '@/components/comments/Comments';
import { requireClient } from '@/lib/guards';
import { renderSnapshotHtml } from '@/lib/public-page';

export const dynamic = 'force-dynamic';

export default async function PortalPageView({ params }: { params: Promise<{ pageId: string }> }) {
  const actor = await requireClient();
  const { pageId } = await params;

  const page = await getPageById(pageId);
  if (!page || page.archivedAt) notFound();
  const project = await getProjectById(page.projectId);
  if (!project) notFound();
  const client = await getClientById(project.clientId);
  if (!client || client.orgId !== actor.orgId || client.archivedAt) notFound();

  const membership = await getMembershipRole(project.id, actor.id);
  // canAccess enforces: client guests read only client/public pages.
  const canRead = canAccess(
    actor,
    {
      type: 'page',
      orgId: actor.orgId,
      projectId: project.id,
      membership,
      visibility: page.visibility,
      published: page.published,
      authorId: page.createdBy,
    },
    'read',
  );
  if (!canRead) notFound();

  const [html, comments, canComment] = await Promise.all([
    renderSnapshotHtml(page.content, page.contentText, {
      subject: actor,
      page: { orgId: actor.orgId, projectId: project.id, visibility: page.visibility },
    }),
    listComments('page', page.id),
    canUserAccessComment(actor.id, 'page', page.id, 'write'),
  ]);

  return (
    <article className="flex flex-col gap-6">
      <div>
        <Link
          href={`/portal/projects/${project.id}`}
          className="text-sm text-ink-muted hover:text-ink hover:underline"
        >
          ← {project.name}
        </Link>
        <h1 className="mt-2 font-display text-3xl font-semibold leading-tight tracking-tight text-ink">
          {page.title}
        </h1>
        <div className="mt-6 h-px w-12 bg-accent" aria-hidden />
      </div>
      <div className="prose-radiona" dangerouslySetInnerHTML={{ __html: html }} />
      <div className="border-t border-line pt-6">
        <Comments
          entityType="page"
          entityId={page.id}
          comments={comments}
          currentUserId={actor.id}
          canComment={canComment}
        />
      </div>
    </article>
  );
}
