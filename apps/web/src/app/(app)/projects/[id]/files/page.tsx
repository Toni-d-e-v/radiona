import { listAttachments } from '@radiona/db';
import { requireProject } from '@/lib/project-access';
import { Attachments } from '@/components/files/Attachments';
import { AppPage } from '@/components/ui';

export const dynamic = 'force-dynamic';

export default async function ProjectFilesPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { project, canWrite, canShare } = await requireProject(id);

  const all = await listAttachments(project.id);
  const files = canWrite ? all : all.filter((file) => file.clientVisible);

  return (
    <AppPage className="max-w-[60rem]">
      <Attachments projectId={project.id} files={files} canUpload={canWrite} canShare={canShare} />
    </AppPage>
  );
}
