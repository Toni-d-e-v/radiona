'use client';

import { UserPlus } from 'lucide-react';
import type { ClientMemberItem } from '@radiona/db';
import { addClientMemberAction, removeClientMemberAction } from '@/server/client-member-actions';
import { ActionForm, Avatar, Badge, Button, Card, FormMessage, Select } from '@/components/ui';
import { useFormAction } from '@/lib/use-form-action';
import { useRefreshOnSuccess } from '@/lib/use-refresh-on-success';

/**
 * Who works on this client as a whole: on every project now and every project
 * created later. Owners and admins see all clients anyway, so the picker offers
 * team members only.
 */
export function ClientTeam({
  clientId,
  clientName,
  members,
  candidates,
}: {
  clientId: string;
  clientName: string;
  members: ClientMemberItem[];
  candidates: { id: string; name: string; email: string }[];
}) {
  const [state, form, pending] = useFormAction(addClientMemberAction);
  useRefreshOnSuccess(state);

  return (
    <Card className="flex flex-col gap-4 p-4">
      {members.length === 0 ? (
        <p className="text-ui text-ink-muted">
          Nobody is assigned to {clientName} as a whole. Team members see only the projects they’re
          added to; assign someone here to give them every project, now and later.
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {members.map((member) => (
            <li key={member.userId} className="flex items-center gap-2.5">
              <Avatar name={member.name} src={member.avatarUrl} size="md" />
              <span className="min-w-0 flex-1 text-ui">
                <span className="block truncate text-ink">{member.name}</span>
                <span className="block truncate text-meta text-ink-muted">{member.email}</span>
              </span>
              <Badge>{member.role === 'lead' ? 'Lead' : 'Member'}</Badge>
              <ActionForm
                action={removeClientMemberAction}
                confirm={{
                  title: `Remove ${member.name} from ${clientName}?`,
                  body: 'They lose access to all of this client’s projects. Their work stays.',
                  confirmLabel: 'Remove',
                  tone: 'danger',
                }}
              >
                <input type="hidden" name="clientId" value={clientId} />
                <input type="hidden" name="userId" value={member.userId} />
                <Button type="submit" variant="ghost" size="sm">
                  Remove
                </Button>
              </ActionForm>
            </li>
          ))}
        </ul>
      )}

      {candidates.length > 0 ? (
        <form {...form} className="flex flex-wrap items-center gap-2 border-t border-line pt-4">
          <input type="hidden" name="clientId" value={clientId} />
          <Select
            name="userId"
            aria-label="Team member"
            defaultValue=""
            className="min-w-0 flex-1"
            required
          >
            <option value="" disabled>
              Choose a team member…
            </option>
            {candidates.map((candidate) => (
              <option key={candidate.id} value={candidate.id}>
                {candidate.name} ({candidate.email})
              </option>
            ))}
          </Select>
          <Select name="role" aria-label="Role" defaultValue="member">
            <option value="member">Member</option>
            <option value="lead">Lead</option>
          </Select>
          <Button type="submit" disabled={pending}>
            <UserPlus />
            {pending ? 'Adding…' : 'Add to client'}
          </Button>
          <FormMessage error={state.error} />
        </form>
      ) : members.length === 0 ? (
        <p className="text-meta text-ink-subtle">
          Invite team members in Settings → Members first. Owners and admins already see every
          client.
        </p>
      ) : null}
    </Card>
  );
}
