import { Activity } from 'lucide-react';
import { listProjectActivity } from '@radiona/db';
import { requireProject } from '@/lib/project-access';
import { AppPage, Card, EmptyState } from '@/components/ui';
import { ActivityRow } from '@/components/workspace/ActivityRow';

export const dynamic = 'force-dynamic';

export default async function ProjectActivityPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { project } = await requireProject(id, 'write');

  const activity = await listProjectActivity(project.id);

  return (
    <AppPage className="max-w-[60rem]">
      {activity.length === 0 ? (
        <EmptyState
          icon={Activity}
          title="Nothing yet"
          description="Creates, updates, comments, and publishes on this project appear here."
        />
      ) : (
        <Card>
          <ul className="divide-y divide-line">
            {activity.map((item) => (
              <ActivityRow key={item.id} item={item} />
            ))}
          </ul>
        </Card>
      )}
    </AppPage>
  );
}
