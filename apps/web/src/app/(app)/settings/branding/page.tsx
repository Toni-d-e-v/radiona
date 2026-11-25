import { redirect } from 'next/navigation';
import { getOrganizationById } from '@radiona/db';
import { BrandingForm } from '@/components/settings/forms';
import { AppPage, Card } from '@/components/ui';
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
      <p className="text-ui text-ink-muted">How the client portal and public pages look.</p>
      <Card className="p-5">
        <BrandingForm
          logoUrl={org?.logoUrl ?? ''}
          primaryColor={org?.primaryColor ?? ''}
          brandDomain={org?.brandDomain ?? ''}
        />
      </Card>
    </AppPage>
  );
}
