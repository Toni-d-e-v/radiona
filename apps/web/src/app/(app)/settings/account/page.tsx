import { redirect } from 'next/navigation';
import { AccountPage } from '@/components/settings/AccountPage';
import { getSignedInUser } from '@/lib/session';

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
  return <AccountPage user={user} passwordChanged={password === 'changed'} />;
}
