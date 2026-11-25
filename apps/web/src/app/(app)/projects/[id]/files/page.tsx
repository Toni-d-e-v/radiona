import { notFound } from 'next/navigation';
import { getMembershipRole, getProjectById, listAttachments } from '@radiona/db';
import { canAccess } from '@radiona/shared';
import { requireStaff } from '@/lib/guards';
import { Attachments } from '@/components/files/Attachments';
import { AppPage } from '@/components/ui';

export const dynamic = 'force-dynamic';

export default async function ProjectFilesPage({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requireStaff();
  const { id } = await params;

  const project = await getProjectById(id);
  if (!project) notFound();
  const membership = await getMembershipRole(project.id, actor.id);
  const canWrite = canAccess(actor, { type: 'project', orgId: actor.orgId, membership }, 'write');
  const files = await listAttachments(project.id);

  return (
    <AppPage width="prose">
      <Attachments projectId={project.id} files={files} canUpload={canWrite} />
    </AppPage>
  );
}
