import { redirect } from 'next/navigation';
import { instanceHasNoUsers } from '@radiona/db';
import { AuthShell } from '@/components/auth/AuthShell';
import { SignupForm } from '@/components/auth/forms';

export const dynamic = 'force-dynamic';

/**
 * First-run only. Once any user exists, signup is closed and this redirects to
 * login — new users join by invitation (build-plan §7.1).
 */
export default async function SignupPage() {
  if (!(await instanceHasNoUsers())) redirect('/login');

  return (
    <AuthShell
      title="Create your workspace"
      subtitle="This first account becomes the owner of the instance."
    >
      <SignupForm />
    </AuthShell>
  );
}
