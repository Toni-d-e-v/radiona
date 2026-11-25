import { notFound } from 'next/navigation';
import { listAddableUsers, listPendingInvitations, listProjectMembers } from '@radiona/db';
import { canAccess } from '@radiona/shared';
import { requireProject } from '@/lib/project-access';
import {
  AddMemberButton,
  InviteToProjectButton,
  MemberRoleSelect,
} from '@/components/workspace/forms';
import { PendingInvitations } from '@/components/workspace/PendingInvitations';
import { removeMemberAction } from '@/server/workspace-actions';
import { ActionForm } from '@/components/ui/ActionForm';
import { AppPage, Avatar, Badge, Button, Card, PageHeader } from '@/components/ui';

export const dynamic = 'force-dynamic';

export default async function MembersPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { actor, project, membership } = await requireProject(id);
  const resource = { type: 'members' as const, orgId: actor.orgId, membership };
  if (!canAccess(actor, resource, 'read')) notFound();
  const canManage = canAccess(actor, resource, 'write');
  const [members, candidates, invitations] = await Promise.all([
    listProjectMembers(project.id),
    canManage ? listAddableUsers(actor.orgId, project.id) : [],
    canManage ? listPendingInvitations(actor.orgId, project.id) : [],
  ]);

  return (
    <AppPage width="prose">
      <PageHeader
        meta={
          <span className="text-ink-muted">
            {members.length} on this project · client guests only see client pages and
            client-visible tasks
          </span>
        }
        actions={
          canManage ? (
            <>
              <InviteToProjectButton projectId={project.id} />
              <AddMemberButton projectId={project.id} candidates={candidates} />
            </>
          ) : null
        }
      />

      <Card>
        <ul className="divide-y divide-line">
          {members.map((member) => (
            <li key={member.userId} className="flex items-center justify-between gap-3 px-4 py-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <Avatar name={member.name} size="lg" />
                <div className="min-w-0">
                  <p className="truncate text-ui text-ink">{member.name}</p>
                  <p className="truncate text-meta text-ink-muted">{member.email}</p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-3">
                {canManage && member.kind === 'staff' ? (
                  <MemberRoleSelect
                    projectId={project.id}
                    userId={member.userId}
                    name={member.name}
                    role={member.role}
                  />
                ) : (
                  <Badge tone={member.role === 'client_guest' ? 'accent' : 'neutral'}>
                    {member.role.replace('_', ' ')}
                  </Badge>
                )}
                {canManage && member.userId !== actor.id ? (
                  <ActionForm
                    action={removeMemberAction}
                    confirm={{
                      title: `Remove ${member.name}?`,
                      body: 'They lose access to this project immediately. Their comments and tracked time stay.',
                      confirmLabel: 'Remove from project',
                    }}
                  >
                    <input type="hidden" name="projectId" value={project.id} />
                    <input type="hidden" name="userId" value={member.userId} />
                    <Button
                      type="submit"
                      variant="ghost"
                      size="sm"
                      className="text-danger hover:bg-danger/10"
                    >
                      Remove
                    </Button>
                  </ActionForm>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      </Card>

      {canManage ? <PendingInvitations invitations={invitations} /> : null}

      {!canManage ? (
        <p className="text-meta text-ink-muted">
          Owners, admins, and project leads can change who’s on this project.
        </p>
      ) : null}
    </AppPage>
  );
}
