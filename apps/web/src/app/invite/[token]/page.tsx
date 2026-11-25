import Link from 'next/link';
import { getInvitationByToken } from '@radiona/db';
import { AuthShell } from '@/components/auth/AuthShell';
import { AcceptInviteForm } from '@/components/auth/forms';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Accept invitation' };

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const invitation = await getInvitationByToken(token);

  const invalid =
    !invitation || invitation.acceptedAt !== null || invitation.expiresAt.getTime() < Date.now();

  if (invalid) {
    return (
      <AuthShell
        title="This invitation isn’t usable"
        subtitle="The link is invalid, already used, or past its expiry date. Ask whoever invited you to send a new one."
        footer={
          <Link className="text-accent-ink hover:underline" href="/login">
            Go to sign in
          </Link>
        }
      >
        <div />
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Accept your invitation" subtitle="Set a password to join the workspace.">
      <AcceptInviteForm token={token} email={invitation.email} />
    </AuthShell>
  );
}
