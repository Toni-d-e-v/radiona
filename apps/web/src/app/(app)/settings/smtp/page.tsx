import { redirect } from 'next/navigation';
import { getOrgSettings } from '@radiona/db';
import { SmtpForm } from '@/components/settings/forms';
import { AppPage, Card } from '@/components/ui';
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
      <p className="text-ui text-ink-muted">
        The mail server that sends invitations and notifications.
      </p>
      <Card className="p-5">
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
