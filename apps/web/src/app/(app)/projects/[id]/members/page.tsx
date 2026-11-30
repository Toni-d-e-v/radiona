import { notFound } from 'next/navigation';
import { listAddableUsers, listPendingInvitations, listProjectMembers } from '@radiona/db';
import { canAccess } from '@radiona/shared';
import { requireProject } from '@/lib/project-access';
import {
  AddMemberButton,
  InviteToProjectButton,
  MemberRoleSelect,
  MemberTitleInput,
} from '@/components/workspace/forms';
import { MemberPermissions } from '@/components/workspace/MemberPermissions';
import { PendingInvitations } from '@/components/workspace/PendingInvitations';
import { removeMemberAction } from '@/server/workspace-actions';
import { ActionForm } from '@/components/ui/ActionForm';
import { AppPage, Avatar, Badge, Button, Card, PageHeader } from '@/components/ui';
import { roleLabel } from '@/lib/status';

export const dynamic = 'force-dynamic';

export default async function MembersPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { actor, project, membership, grants } = await requireProject(id);
  const resource = { type: 'members' as const, orgId: actor.orgId, membership, grants };
  if (!canAccess(actor, resource, 'read')) notFound();
  const canManage = canAccess(actor, resource, 'write');
  // Roles, titles, removals and grants are for owners, admins and leads; a member
  // allowed to invite may only add people.
  const managesTeam =
    canManage &&
    (membership === 'lead' || canAccess(actor, { type: 'org', orgId: actor.orgId }, 'write'));
  const [members, candidates, invitations] = await Promise.all([
    listProjectMembers(project.id),
    canManage ? listAddableUsers(actor.orgId, project.id) : [],
    canManage ? listPendingInvitations(actor.orgId, project.id) : [],
  ]);

  return (
    <AppPage className="max-w-[60rem]">
      <PageHeader
        meta={
          <span className="text-ink-muted">
            Client guests only see documents, tasks and files you share with them.
          </span>
        }
        actions={
          canManage ? (
            <>
              <InviteToProjectButton projectId={project.id} canAddLead={managesTeam} />
              <AddMemberButton
                projectId={project.id}
                candidates={candidates}
                canAddLead={managesTeam}
              />
            </>
          ) : null
        }
      />

      <Card>
        <ul className="divide-y divide-line">
          {members.map((member) => (
            <li
              key={member.userId}
              className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 py-3"
            >
              <div className="flex min-w-0 flex-1 basis-48 items-center gap-2.5">
                <Avatar name={member.name} src={member.avatarUrl} size="lg" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-ui text-ink">
                    {member.name}
                    <span className="ml-2 text-meta text-ink-muted">{member.email}</span>
                  </p>
                  {managesTeam ? (
                    <MemberTitleInput
                      projectId={project.id}
                      userId={member.userId}
                      name={member.name}
                      title={member.title}
                    />
                  ) : member.title ? (
                    <p className="truncate text-meta text-ink-muted">{member.title}</p>
                  ) : null}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                {managesTeam && member.role === 'member' && member.kind === 'staff' ? (
                  <MemberPermissions
                    projectId={project.id}
                    userId={member.userId}
                    name={member.name}
                    grants={{
                      edit: member.canEdit,
                      share: member.canShare,
                      delete: member.canDelete,
                      seeTime: member.canSeeTime,
                      invite: member.canInvite,
                    }}
                  />
                ) : null}
                {managesTeam && member.kind === 'staff' ? (
                  <MemberRoleSelect
                    projectId={project.id}
                    userId={member.userId}
                    name={member.name}
                    role={member.role}
                  />
                ) : (
                  <Badge tone={member.role === 'client_guest' ? 'accent' : 'neutral'}>
                    {roleLabel(member.role)}
                  </Badge>
                )}
                {managesTeam && member.userId !== actor.id ? (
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
