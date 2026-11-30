import { redirect } from 'next/navigation';
import { getOrgSettings } from '@radiona/db';
import { canAccess } from '@radiona/shared';
import { StorageForm } from '@/components/settings/StorageForm';
import { AppPage, Card } from '@/components/ui';
import { requireStaff } from '@/lib/guards';
import { getStorageConfig } from '@/lib/storage';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Storage' };

export default async function StorageSettingsPage() {
  const actor = await requireStaff();
  if (!canAccess(actor, { type: 'orgSecrets', orgId: actor.orgId }, 'write'))
    redirect('/dashboard');
  const [settings, active] = await Promise.all([getOrgSettings(actor.orgId), getStorageConfig()]);

  return (
    <AppPage width="prose">
      <p className="text-ui text-ink-muted">
        Where uploaded files, images and logos are kept.{' '}
        {active.source === 'env'
          ? `Right now the server’s environment decides: ${active.driver === 's3' ? 'S3' : 'local disk'}.`
          : null}
      </p>
      <Card className="p-5">
        <StorageForm
          driver={settings?.storageDriver === 's3' ? 's3' : active.driver}
          endpoint={settings?.s3Endpoint ?? ''}
          region={settings?.s3Region ?? ''}
          bucket={settings?.s3Bucket ?? ''}
          accessKey={settings?.s3AccessKey ?? ''}
          hasSecret={Boolean(settings?.s3SecretKey)}
        />
      </Card>
    </AppPage>
  );
}
