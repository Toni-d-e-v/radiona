import type { PendingInvitation } from '@radiona/db';
import { revokeInvitationAction } from '@/server/workspace-actions';
import { Badge, Button, Card, RelativeDate, Section } from '@/components/ui';
import { ActionForm } from '@/components/ui/ActionForm';

export function PendingInvitations({ invitations }: { invitations: PendingInvitation[] }) {
  if (invitations.length === 0) return null;
  return (
    <Section title="Pending invitations">
      <Card>
        <ul className="divide-y divide-line">
          {invitations.map((invitation) => (
            <li key={invitation.id} className="flex items-center gap-3 px-4 py-2.5 text-ui">
              <span className="min-w-0 flex-1 truncate text-ink">{invitation.email}</span>
              <Badge tone="neutral">
                {(invitation.memberRole ?? invitation.orgRole ?? 'member').replace('_', ' ')}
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
