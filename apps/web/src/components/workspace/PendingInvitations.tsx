import type { PendingInvitation } from '@radiona/db';
import { revokeInvitationAction } from '@/server/workspace-actions';
import { Badge, Button, Card, RelativeDate, Section } from '@/components/ui';
import { roleLabel } from '@/lib/status';
import { ActionForm } from '@/components/ui/ActionForm';

export function PendingInvitations({ invitations }: { invitations: PendingInvitation[] }) {
  if (invitations.length === 0) return null;
  return (
    <Section title="Pending invitations">
      <Card>
        <ul className="divide-y divide-line">
          {invitations.map((invitation) => (
            <li
              key={invitation.id}
              className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5 text-ui"
            >
              <span className="min-w-0 flex-1 basis-48 truncate text-ink">{invitation.email}</span>
              <Badge tone="neutral">
                {roleLabel(invitation.memberRole ?? invitation.orgRole ?? 'member')}
              </Badge>
              <span className="text-meta text-ink-muted">
                Expires <RelativeDate date={invitation.expiresAt} />
              </span>
              <ActionForm action={revokeInvitationAction}>
                <input type="hidden" name="invitationId" value={invitation.id} />
                <Button type="submit" variant="ghost" size="sm">
                  Revoke
                </Button>
              </ActionForm>
            </li>
          ))}
        </ul>
      </Card>
    </Section>
  );
}
