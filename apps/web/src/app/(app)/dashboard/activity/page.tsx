import { redirect } from 'next/navigation';
import { Activity } from 'lucide-react';
import { listOrgActivity } from '@radiona/db';
import { requireStaff, isOwnerAdmin } from '@/lib/guards';
import { AppPage, Card, EmptyState, PageHeader } from '@/components/ui';
import { ActivityRow } from '@/components/workspace/ActivityRow';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Activity' };

export default async function OrgActivityPage() {
  const actor = await requireStaff();
  if (!isOwnerAdmin(actor)) redirect('/dashboard');

  const activity = await listOrgActivity(actor.orgId);

  return (
    <AppPage className="max-w-[60rem]">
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
              <ActivityRow key={item.id} item={item} />
            ))}
          </ul>
        </Card>
      )}
    </AppPage>
  );
}
