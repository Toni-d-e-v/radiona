import { Activity } from 'lucide-react';
import { listProjectActivity } from '@radiona/db';
import { requireProject } from '@/lib/project-access';
import { AppPage, Card, EmptyState, RelativeDate } from '@/components/ui';
import { activityText } from '@/lib/status';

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
              <li key={item.id} className="flex items-baseline gap-2 px-4 py-2.5 text-ui">
                <span className="font-medium text-ink">{item.actorName ?? 'Someone'}</span>
                <span className="text-ink-muted">{activityText(item.action, item.entityType)}</span>
                <RelativeDate date={item.createdAt} className="ml-auto shrink-0 text-meta" />
              </li>
            ))}
          </ul>
        </Card>
      )}
    </AppPage>
  );
}
