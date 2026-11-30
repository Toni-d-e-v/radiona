'use client';

import { useEffect } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { setMemberGrantsAction } from '@/server/workspace-actions';
import { Button, Checkbox, FormMessage } from '@/components/ui';
import { FormDialog } from '@/components/ui/FormDialog';
import { useFormAction } from '@/lib/use-form-action';
import { useRefreshOnSuccess } from '@/lib/use-refresh-on-success';

export interface GrantValues {
  edit: boolean;
  share: boolean;
  delete: boolean;
  seeTime: boolean;
  invite: boolean;
}

const OPTIONS: { key: keyof GrantValues; label: string; hint: string }[] = [
  { key: 'edit', label: 'Edit', hint: 'Write documents, tasks and files. Off: read only.' },
  {
    key: 'share',
    label: 'Share with the client',
    hint: 'Set documents to Client or Public, publish them, show tasks and files in the portal.',
  },
  { key: 'delete', label: 'Delete', hint: 'Archive and delete documents, tasks and files.' },
  {
    key: 'seeTime',
    label: 'See everyone’s time',
    hint: 'Off: they see only the hours they logged.',
  },
  {
    key: 'invite',
    label: 'Invite people',
    hint: 'Add teammates and invite clients to this project.',
  },
];

function PermissionsForm({
  projectId,
  userId,
  grants,
  close,
}: {
  projectId: string;
  userId: string;
  grants: GrantValues;
  close: () => void;
}) {
  const [state, form, pending] = useFormAction(setMemberGrantsAction);
  useRefreshOnSuccess(state);
  useEffect(() => {
    if (state.ok) close();
  }, [state, close]);

  return (
    <form {...form} className="flex flex-col gap-4">
      <input type="hidden" name="projectId" value={projectId} />
      <input type="hidden" name="userId" value={userId} />
      <ul className="flex flex-col gap-3">
        {OPTIONS.map((option) => (
          <li key={option.key}>
            <label className="flex cursor-pointer items-start gap-3">
              <Checkbox name={option.key} defaultChecked={grants[option.key]} className="mt-0.5" />
              <span>
                <span className="block text-ui font-medium text-ink">{option.label}</span>
                <span className="block text-meta text-ink-muted">{option.hint}</span>
              </span>
            </label>
          </li>
        ))}
      </ul>
      <FormMessage error={state.error} />
      <div className="flex justify-end">
        <Button type="submit" variant="primary" disabled={pending}>
          {pending ? 'Saving…' : 'Save permissions'}
        </Button>
      </div>
    </form>
  );
}

/** What one member may do on this project, for owners, admins and leads to set. */
export function MemberPermissions({
  projectId,
  userId,
  name,
  grants,
}: {
  projectId: string;
  userId: string;
  name: string;
  grants: GrantValues;
}) {
  const limited = Object.entries(grants).some(([key, value]) =>
    key === 'invite' ? value : !value,
  );
  return (
    <FormDialog
      label={limited ? 'Custom permissions' : 'Permissions'}
      ariaLabel={`Permissions of ${name}`}
      variant="ghost"
      size="sm"
      icon={<SlidersHorizontal />}
      title={`What ${name} can do here`}
      description="Leads, owners and admins can always do everything."
    >
      {(close) => (
        <PermissionsForm projectId={projectId} userId={userId} grants={grants} close={close} />
      )}
    </FormDialog>
  );
}
