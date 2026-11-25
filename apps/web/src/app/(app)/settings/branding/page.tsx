import { redirect } from 'next/navigation';
import { getOrganizationById } from '@radiona/db';
import { BrandingForm } from '@/components/settings/forms';
import { AppPage, Card, PageHeader } from '@/components/ui';
import { canAccess } from '@radiona/shared';
import { requireStaff } from '@/lib/guards';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Branding' };

export default async function SettingsPage() {
  const actor = await requireStaff();
  if (!canAccess(actor, { type: 'org', orgId: actor.orgId }, 'write')) redirect('/dashboard');
  const org = await getOrganizationById(actor.orgId);

  return (
    <AppPage width="prose">
      <PageHeader
        title="Branding"
        meta={<span className="text-ink-muted">How clients see you</span>}
      />
      <Card className="p-4">
        <BrandingForm
          logoUrl={org?.logoUrl ?? ''}
          primaryColor={org?.primaryColor ?? ''}
          brandDomain={org?.brandDomain ?? ''}
        />
      </Card>
    </AppPage>
  );
}
