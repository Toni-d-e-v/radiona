import Link from 'next/link';
import { AuthShell } from '@/components/auth/AuthShell';
import { ForgotForm } from '@/components/auth/forms';

export const metadata = { title: 'Reset password' };

export default function ForgotPage() {
  return (
    <AuthShell
      title="Reset your password"
      subtitle="We’ll email you a link to set a new one."
      footer={
        <Link className="text-accent-ink hover:underline" href="/login">
          Back to sign in
        </Link>
      }
    >
      <ForgotForm />
    </AuthShell>
  );
}
