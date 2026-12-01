import { redirect } from 'next/navigation';
import { AccountPage } from '@/components/settings/AccountPage';
import { listApiTokensForUser } from '@radiona/db';
import { DEMO_ENABLED } from '@/lib/demo';
import { getSignedInUser } from '@/lib/session';
import { appUrl } from '@/lib/urls';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Account' };

export default async function SettingsAccountPage({
  searchParams,
}: {
  searchParams: Promise<{ password?: string }>;
}) {
  const user = await getSignedInUser();
  if (!user) redirect('/login');
  const { password } = await searchParams;
  // The portal has its own account page; tokens are for the team, never the demo.
  const apiTokens =
    user.kind === 'staff' && !DEMO_ENABLED
      ? { tokens: await listApiTokensForUser(user.id), appUrl: appUrl() }
      : undefined;
  return <AccountPage user={user} passwordChanged={password === 'changed'} apiTokens={apiTokens} />;
}
