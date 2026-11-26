import { redirect } from 'next/navigation';
import { AccountPage } from '@/components/settings/AccountPage';
import { requireClient } from '@/lib/guards';
import { getSignedInUser } from '@/lib/session';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Account' };

export default async function PortalAccountPage({
  searchParams,
}: {
  searchParams: Promise<{ password?: string }>;
}) {
  await requireClient();
  const user = await getSignedInUser();
  if (!user) redirect('/login');
  const { password } = await searchParams;
  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-display text-3xl font-semibold tracking-tight text-ink">Your account</h1>
      <AccountPage user={user} passwordChanged={password === 'changed'} />
    </div>
  );
}
