import { notFound } from 'next/navigation';
import { Activity } from 'lucide-react';
import { getProjectById, listProjectActivity } from '@radiona/db';
import { requireStaff } from '@/lib/guards';
import { AppPage, Card, EmptyState, RelativeDate } from '@/components/ui';

export const dynamic = 'force-dynamic';

export default async function ProjectActivityPage({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff();
  const { id } = await params;

  const project = await getProjectById(id);
  if (!project) notFound();
  const activity = await listProjectActivity(project.id);

  return (
    <AppPage width="prose">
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
                <span className="text-ink-muted">
                  {item.action} {item.entityType}
                </span>
                <RelativeDate date={item.createdAt} className="ml-auto shrink-0 text-meta" />
              </li>
            ))}
          </ul>
        </Card>
      )}
    </AppPage>
  );
}
