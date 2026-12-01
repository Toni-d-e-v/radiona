import { notFound, redirect } from 'next/navigation';
import { canUserAccessPage, getOrganizationById, getPageById } from '@radiona/db';
import { AutoPrint } from '@/components/editor/AutoPrint';
import { getActor } from '@/lib/session';
import { renderSnapshotHtml } from '@/lib/public-page';

export const dynamic = 'force-dynamic';

/**
 * A document laid out for paper: no app around it, light colors, the agency's
 * name on top. The browser's print dialog turns it into a PDF.
 */
export default async function PrintPage({
  params,
  searchParams,
}: {
  params: Promise<{ pageId: string }>;
  searchParams: Promise<{ auto?: string }>;
}) {
  const actor = await getActor();
  const { pageId } = await params;
  if (!actor) redirect(`/login`);
  // Not found and not allowed look the same.
  if (!(await canUserAccessPage(actor.id, pageId, 'read'))) notFound();
  const page = await getPageById(pageId);
  if (!page || page.archivedAt) notFound();
  const [org, { auto }] = await Promise.all([getOrganizationById(actor.orgId), searchParams]);
  const html = await renderSnapshotHtml(page.content, page.contentText, {
    subject: actor,
    page: { orgId: actor.orgId, projectId: page.projectId, visibility: page.visibility },
  });

  return (
    <div className="print-sheet min-h-screen bg-white text-[#16181d]">
      <div className="print-hide sticky top-0 border-b border-[#e3e5e0] bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3 px-6 py-3">
          <p className="text-sm text-[#5b6069]">
            In the print dialog, choose <strong>Save as PDF</strong> as the destination.
          </p>
          <AutoPrint auto={auto === '1'} />
        </div>
      </div>
      <main className="mx-auto max-w-2xl px-6 py-12 print:px-0 print:py-0">
        <p className="text-sm font-semibold tracking-tight text-[#5b6069]">{org?.name}</p>
        <h1 className="mt-2 font-display text-4xl font-semibold leading-tight tracking-tight">
          {page.title}
        </h1>
        <article
          className="prose-radiona prose-print mt-8"
          dangerouslySetInnerHTML={{ __html: html }}
        />
      </main>
    </div>
  );
}
