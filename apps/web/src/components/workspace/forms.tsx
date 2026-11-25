'use client';

import { useActionState, useEffect } from 'react';
import { Plus, UserPlus } from 'lucide-react';
import {
  addMemberAction,
  createClientAction,
  createProjectAction,
  type ActionState,
} from '@/server/workspace-actions';
import { Button, Field, FormMessage, Input, Select, Textarea } from '@/components/ui';
import { FormDialog } from '@/components/ui/FormDialog';
import { useRefreshOnSuccess } from '@/lib/use-refresh-on-success';

const initial: ActionState = {};

/** Close the surrounding dialog once the action reports success. */
function useCloseOnSuccess(state: ActionState, onDone?: () => void) {
  useEffect(() => {
    if (state.ok) onDone?.();
  }, [state.ok, onDone]);
}

function CreateClientForm({ onDone }: { onDone?: () => void }) {
  const [state, action, pending] = useActionState(createClientAction, initial);
  useRefreshOnSuccess(state);
  useCloseOnSuccess(state, onDone);

  return (
    <form action={action} className="flex flex-col gap-3">
      <Field label="Client name">
        <Input name="name" required autoFocus placeholder="Acme Inc" />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Contact name">
          <Input name="contactName" placeholder="Optional" />
        </Field>
        <Field label="Contact email">
          <Input name="contactEmail" type="email" placeholder="Optional" />
        </Field>
      </div>
      <FormMessage error={state.error} message={state.message} />
      <div className="flex justify-end">
        <Button type="submit" variant="primary" disabled={pending}>
          {pending ? 'Creating…' : 'Create client'}
        </Button>
      </div>
    </form>
  );
}

export function NewClientButton() {
  return (
    <FormDialog
      label="New client"
      icon={<Plus />}
      title="New client"
      description="Projects live under a client."
    >
      {(close) => <CreateClientForm onDone={close} />}
    </FormDialog>
  );
}

function CreateProjectForm({ clientId, onDone }: { clientId: string; onDone?: () => void }) {
  const [state, action, pending] = useActionState(createProjectAction, initial);
  useRefreshOnSuccess(state);
  useCloseOnSuccess(state, onDone);

  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="clientId" value={clientId} />
      <Field label="Project name">
        <Input name="name" required autoFocus placeholder="Website redesign" />
      </Field>
      <Field label="Description">
        <Textarea name="description" rows={3} placeholder="Optional" />
      </Field>
      <FormMessage error={state.error} message={state.message} />
      <div className="flex justify-end">
        <Button type="submit" variant="primary" disabled={pending}>
          {pending ? 'Creating…' : 'Create project'}
        </Button>
      </div>
    </form>
  );
}

export function NewProjectButton({ clientId }: { clientId: string }) {
  return (
    <FormDialog label="New project" icon={<Plus />} title="New project">
      {(close) => <CreateProjectForm clientId={clientId} onDone={close} />}
    </FormDialog>
  );
}

function AddMemberForm({
  projectId,
  candidates,
  onDone,
}: {
  projectId: string;
  candidates: { id: string; name: string; email: string; kind: 'staff' | 'client' }[];
  onDone?: () => void;
}) {
  const [state, action, pending] = useActionState(addMemberAction, initial);
  useRefreshOnSuccess(state);
  useCloseOnSuccess(state, onDone);

  if (candidates.length === 0) {
    return (
      <p className="text-sm text-ink-muted">
        Everyone in the workspace is already on this project. Invite someone new from the dashboard
        first.
      </p>
    );
  }

  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="projectId" value={projectId} />
      <Field label="Person">
        <Select name="userId" required autoFocus>
          {candidates.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} — {c.email}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Role" hint="Client guests only see client pages and client-visible tasks.">
        <Select name="role" defaultValue="member">
          <option value="lead">Lead</option>
          <option value="member">Member</option>
          <option value="client_guest">Client guest</option>
        </Select>
      </Field>
      <FormMessage error={state.error} message={state.message} />
      <div className="flex justify-end">
        <Button type="submit" variant="primary" disabled={pending}>
          {pending ? 'Adding…' : 'Add to project'}
        </Button>
      </div>
    </form>
  );
}

export function AddMemberButton({
  projectId,
  candidates,
}: {
  projectId: string;
  candidates: { id: string; name: string; email: string; kind: 'staff' | 'client' }[];
}) {
  return (
    <FormDialog label="Add member" icon={<UserPlus />} title="Add someone to this project">
      {(close) => <AddMemberForm projectId={projectId} candidates={candidates} onDone={close} />}
    </FormDialog>
  );
}
