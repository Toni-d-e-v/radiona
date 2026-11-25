import { redirect } from 'next/navigation';
import { getOrgSettings } from '@radiona/db';
import { SmtpForm } from '@/components/settings/forms';
import { AppPage, Card, PageHeader } from '@/components/ui';
import { canAccess } from '@radiona/shared';
import { requireStaff } from '@/lib/guards';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Email' };

export default async function SettingsPage() {
  const actor = await requireStaff();
  if (!canAccess(actor, { type: 'orgSecrets', orgId: actor.orgId }, 'write'))
    redirect('/dashboard');
  const settings = await getOrgSettings(actor.orgId);

  return (
    <AppPage width="prose">
      <PageHeader
        title="Email"
        meta={
          <span className="text-ink-muted">
            Outgoing mail server for invitations and notifications
          </span>
        }
      />
      <Card className="p-4">
        <SmtpForm
          host={settings?.smtpHost ?? ''}
          port={settings?.smtpPort ?? 587}
          user={settings?.smtpUser ?? ''}
          from={settings?.smtpFrom ?? ''}
          hasPassword={Boolean(settings?.smtpPass)}
        />
      </Card>
    </AppPage>
  );
}
