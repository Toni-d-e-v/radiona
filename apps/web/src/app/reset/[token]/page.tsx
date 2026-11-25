import { AuthShell } from '@/components/auth/AuthShell';
import { ResetForm } from '@/components/auth/forms';

export default async function ResetPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return (
    <AuthShell title="Choose a new password">
      <ResetForm token={token} />
    </AuthShell>
  );
}
