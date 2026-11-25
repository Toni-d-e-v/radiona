import { redirect } from 'next/navigation';
import { getOrganizationById } from '@radiona/db';
import { OrganizationForm } from '@/components/settings/forms';
import { AppPage, Card, PageHeader } from '@/components/ui';
import { canAccess } from '@radiona/shared';
import { requireStaff } from '@/lib/guards';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Organization' };

export default async function SettingsPage() {
  const actor = await requireStaff();
  if (!canAccess(actor, { type: 'org', orgId: actor.orgId }, 'write')) redirect('/dashboard');
  const org = await getOrganizationById(actor.orgId);

  return (
    <AppPage width="prose">
      <PageHeader
        title="Organization"
        meta={<span className="text-ink-muted">Your agency’s details</span>}
      />
      <Card className="p-4">
        <OrganizationForm name={org?.name ?? ''} currency={org?.defaultCurrency ?? 'USD'} />
      </Card>
    </AppPage>
  );
}
