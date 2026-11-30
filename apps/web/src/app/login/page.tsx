import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AuthShell } from '@/components/auth/AuthShell';
import { LoginForm } from '@/components/auth/forms';
import { DemoSignIn } from '@/components/auth/DemoSignIn';
import { DEMO_ACCOUNTS, DEMO_ENABLED } from '@/lib/demo';
import { getActor } from '@/lib/session';

export const metadata = { title: 'Sign in' };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ reset?: string }>;
}) {
  if (await getActor()) redirect('/');
  const { reset } = await searchParams;

  return (
    <AuthShell
      title="Sign in"
      subtitle={reset ? 'Your password is updated — sign in with the new one.' : 'Welcome back.'}
      footer={
        <Link className="text-accent-ink hover:underline" href="/forgot">
          Forgot your password?
        </Link>
      }
    >
      {DEMO_ENABLED ? (
        <DemoSignIn agency={DEMO_ACCOUNTS.agency} client={DEMO_ACCOUNTS.client} />
      ) : null}
      <LoginForm />
    </AuthShell>
  );
}
