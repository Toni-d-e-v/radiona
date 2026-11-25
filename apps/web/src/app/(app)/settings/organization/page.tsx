import { redirect } from 'next/navigation';
import { getOrganizationById } from '@radiona/db';
import { OrganizationForm } from '@/components/settings/forms';
import { AppPage, Card } from '@/components/ui';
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
      <p className="text-ui text-ink-muted">Your agency’s name and the currency you bill in.</p>
      <Card className="p-5">
        <OrganizationForm
          name={org?.name ?? ''}
          currency={org?.defaultCurrency ?? 'USD'}
          rate={org?.defaultRateCents ? (org.defaultRateCents / 100).toFixed(2) : ''}
        />
      </Card>
    </AppPage>
  );
}
