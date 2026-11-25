import { redirect } from 'next/navigation';
import { Activity } from 'lucide-react';
import { listOrgActivity } from '@radiona/db';
import { requireStaff, isOwnerAdmin } from '@/lib/guards';
import { Card, EmptyState, PageHeader } from '@/components/ui';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Activity' };

export default async function OrgActivityPage() {
  const actor = await requireStaff();
  if (!isOwnerAdmin(actor)) redirect('/dashboard');

  const activity = await listOrgActivity(actor.orgId);

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <PageHeader
        title="Activity"
        meta={<span className="text-ink-muted">Everything happening across the workspace</span>}
      />

      {activity.length === 0 ? (
        <EmptyState
          icon={Activity}
          title="Nothing yet"
          description="Creates, updates, comments, and publishes show up here."
        />
      ) : (
        <Card>
          <ul className="divide-y divide-line">
            {activity.map((item) => (
              <li key={item.id} className="flex items-baseline gap-2 px-4 py-2.5 text-[0.8125rem]">
                <span className="font-medium text-ink">{item.actorName ?? 'Someone'}</span>
                <span className="text-ink-muted">
                  {item.action} {item.entityType}
                </span>
                <time className="ml-auto shrink-0 tabular text-xs text-ink-subtle">
                  {item.createdAt.toISOString().slice(0, 10)}
                </time>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
