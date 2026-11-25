import { redirect } from 'next/navigation';
import { listOrgUsers, listPendingInvitations } from '@radiona/db';
import { InviteUserForm } from '@/components/auth/forms';
import { OrgRoleSelect } from '@/components/settings/forms';
import { PendingInvitations } from '@/components/workspace/PendingInvitations';
import { AppPage, Avatar, Badge, Card, PageHeader, Section } from '@/components/ui';
import { canAccess } from '@radiona/shared';
import { requireStaff } from '@/lib/guards';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Members' };

export default async function SettingsPage() {
  const actor = await requireStaff();
  if (!canAccess(actor, { type: 'org', orgId: actor.orgId }, 'write')) redirect('/dashboard');

  const [users, invitations] = await Promise.all([
    listOrgUsers(actor.orgId),
    listPendingInvitations(actor.orgId),
  ]);

  return (
    <AppPage width="prose">
      <PageHeader
        title="Members"
        meta={<span className="text-ink-muted">Everyone with an account here</span>}
      />
      <Section title="Invite a teammate">
        <Card className="p-4">
          <InviteUserForm />
          <p className="mt-2 text-meta text-ink-muted">
            To invite a client, open a project’s Team tab.
          </p>
        </Card>
      </Section>
      <PendingInvitations invitations={invitations} />
      <Card>
        <ul className="divide-y divide-line">
          {users.map((user) => (
            <li key={user.id} className="flex items-center gap-3 px-4 py-2.5 text-ui">
              <Avatar name={user.name} size="lg" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-ink">{user.name}</span>
                <span className="block truncate text-meta text-ink-muted">{user.email}</span>
              </span>
              {(user.orgRole === 'admin' || user.orgRole === 'member') && user.id !== actor.id ? (
                <OrgRoleSelect userId={user.id} name={user.name} role={user.orgRole} />
              ) : (
                <Badge tone={user.kind === 'client' ? 'accent' : 'neutral'}>
                  {user.orgRole ?? user.kind}
                </Badge>
              )}
            </li>
          ))}
        </ul>
      </Card>
    </AppPage>
  );
}
