import { redirect } from 'next/navigation';
import { getOrganizationById } from '@radiona/db';
import { ImageUpload } from '@/components/images/ImageUpload';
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
      <Card className="flex flex-col gap-2 p-5">
        <p className="text-meta font-medium text-ink-muted">Logo</p>
        <ImageUpload
          purpose="org_logo"
          current={org?.logoUrl ?? null}
          label="logo"
          fallback={<span aria-hidden>{org?.name.slice(0, 1) ?? '?'}</span>}
        />
        <p className="text-meta text-ink-subtle">
          Shown in the client portal, on public pages and on invoices.
        </p>
      </Card>
      <Card className="p-5">
        <BrandingForm primaryColor={org?.primaryColor ?? ''} brandDomain={org?.brandDomain ?? ''} />
      </Card>
    </AppPage>
  );
}
