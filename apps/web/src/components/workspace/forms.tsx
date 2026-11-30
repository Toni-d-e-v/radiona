'use client';

import { useFormAction } from '@/lib/use-form-action';
import { useEffect, useRef, useState } from 'react';
import { Mail, Pencil, Plus, UserPlus } from 'lucide-react';
import {
  addMemberAction,
  createClientAction,
  createProjectAction,
  inviteClientAction,
  inviteToProjectAction,
  setMemberTitleAction,
  updateClientAction,
  updateProjectAction,
} from '@/server/workspace-actions';
import type { ActionState } from '@/lib/action-state';
import { Button, Checkbox, Field, FormMessage, Input, Select, Textarea } from '@/components/ui';
import { FormDialog } from '@/components/ui/FormDialog';
import { projectStatusLabel } from '@/lib/status';
import { formDataOf, useAction } from '@/lib/use-action';
import { useRefreshOnSuccess } from '@/lib/use-refresh-on-success';

/** Close the surrounding dialog once the action reports success. */
function useCloseOnSuccess(state: ActionState, onDone?: () => void) {
  const done = useRef(onDone);
  useEffect(() => {
    if (state.ok) done.current?.();
  }, [state]);
}

function CreateClientForm({ onDone }: { onDone?: () => void }) {
  const [state, form, pending] = useFormAction(createClientAction);
  useRefreshOnSuccess(state);
  useCloseOnSuccess(state, onDone);

  return (
    <form {...form} className="flex flex-col gap-3">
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
  const [state, form, pending] = useFormAction(createProjectAction);
  useRefreshOnSuccess(state);
  useCloseOnSuccess(state, onDone);

  return (
    <form {...form} className="flex flex-col gap-3">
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
  canAddLead,
  onDone,
}: {
  projectId: string;
  candidates: { id: string; name: string; email: string; kind: 'staff' | 'client' }[];
  canAddLead: boolean;
  onDone?: () => void;
}) {
  const [state, form, pending] = useFormAction(addMemberAction);
  useRefreshOnSuccess(state);
  useCloseOnSuccess(state, onDone);

  const [userId, setUserId] = useState(candidates[0]?.id ?? '');
  const person = candidates.find((candidate) => candidate.id === userId);

  if (candidates.length === 0) {
    return (
      <p className="text-sm text-ink-muted">
        Everyone in the workspace is already on this project. Use “Invite by email” for someone new.
      </p>
    );
  }

  return (
    <form {...form} className="flex flex-col gap-3">
      <input type="hidden" name="projectId" value={projectId} />
      <Field label="Person">
        <Select
          name="userId"
          required
          autoFocus
          value={userId}
          onChange={(event) => setUserId(event.target.value)}
        >
          {candidates.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} — {c.email}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Role" hint="Client guests only see client pages and client-visible tasks.">
        {person?.kind === 'client' ? (
          <Select name="role" key="client">
            <option value="client_guest">Client guest</option>
          </Select>
        ) : (
          <Select name="role" key="staff" defaultValue="member">
            {canAddLead ? <option value="lead">Lead</option> : null}
            <option value="member">Member</option>
          </Select>
        )}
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
  canAddLead = true,
}: {
  projectId: string;
  candidates: { id: string; name: string; email: string; kind: 'staff' | 'client' }[];
  /** Only owners, admins and leads may add a lead (the server checks this too). */
  canAddLead?: boolean;
}) {
  return (
    <FormDialog label="Add member" icon={<UserPlus />} title="Add someone to this project">
      {(close) => (
        <AddMemberForm
          projectId={projectId}
          candidates={candidates}
          canAddLead={canAddLead}
          onDone={close}
        />
      )}
    </FormDialog>
  );
}

function InviteToProjectForm({
  projectId,
  canAddLead,
}: {
  projectId: string;
  canAddLead: boolean;
}) {
  const [state, form, pending] = useFormAction(inviteToProjectAction);
  useRefreshOnSuccess(state, { quiet: true });
  return (
    <form {...form} className="flex flex-col gap-3">
      <input type="hidden" name="projectId" value={projectId} />
      <Field label="Email">
        <Input name="email" type="email" required autoFocus placeholder="name@client.com" />
      </Field>
      <Field label="Role" hint="Client guests use the portal and only see what you share.">
        <Select name="memberRole" defaultValue="client_guest">
          <option value="client_guest">Client guest</option>
          <option value="member">Team member</option>
          {canAddLead ? <option value="lead">Team lead</option> : null}
        </Select>
      </Field>
      <FormMessage error={state.error} message={state.message} />
      <div className="flex justify-end">
        <Button type="submit" variant="primary" disabled={pending}>
          {pending ? 'Sending…' : 'Send invitation'}
        </Button>
      </div>
    </form>
  );
}

export function InviteToProjectButton({
  projectId,
  canAddLead = true,
}: {
  projectId: string;
  canAddLead?: boolean;
}) {
  return (
    <FormDialog
      label="Invite by email"
      icon={<Mail />}
      variant="secondary"
      title="Invite someone to this project"
    >
      {() => <InviteToProjectForm projectId={projectId} canAddLead={canAddLead} />}
    </FormDialog>
  );
}

/** Applies on change; a rejected change snaps back to the saved role. */
export function MemberRoleSelect({
  projectId,
  userId,
  name,
  role,
}: {
  projectId: string;
  userId: string;
  name: string;
  role: string;
}) {
  const { run, pending } = useAction();
  return (
    <Select
      aria-label={`Role of ${name}`}
      value={role}
      disabled={pending}
      className="w-28"
      onChange={(event) => {
        const next = event.target.value;
        void run(() => addMemberAction({}, formDataOf({ projectId, userId, role: next })));
      }}
    >
      {role === 'client_guest' ? <option value="client_guest">Client guest</option> : null}
      <option value="lead">Lead</option>
      <option value="member">Member</option>
    </Select>
  );
}

export interface EditableClient {
  id: string;
  name: string;
  contactName: string | null;
  contactEmail: string | null;
  notes: string | null;
  description: string | null;
  contactPhone: string | null;
  website: string | null;
  address: string | null;
  taxId: string | null;
}

function EditClientForm({ client, onDone }: { client: EditableClient; onDone: () => void }) {
  const [state, form, pending] = useFormAction(updateClientAction);
  useRefreshOnSuccess(state);
  useCloseOnSuccess(state, onDone);
  return (
    <form {...form} className="flex flex-col gap-3">
      <input type="hidden" name="clientId" value={client.id} />
      <Field label="Client name">
        <Input name="name" required autoFocus defaultValue={client.name} />
      </Field>
      <Field label="About" hint="What they do and what you do for them. Your team sees this.">
        <Textarea name="description" rows={3} defaultValue={client.description ?? ''} />
      </Field>
      <fieldset className="grid gap-3 sm:grid-cols-3">
        <legend className="mb-2 text-ui font-semibold text-ink">Main contact</legend>
        <Field label="Name">
          <Input name="contactName" defaultValue={client.contactName ?? ''} autoComplete="off" />
        </Field>
        <Field label="Email">
          <Input name="contactEmail" type="email" defaultValue={client.contactEmail ?? ''} />
        </Field>
        <Field label="Phone">
          <Input name="contactPhone" type="tel" defaultValue={client.contactPhone ?? ''} />
        </Field>
      </fieldset>
      <fieldset className="grid gap-3 sm:grid-cols-2">
        <legend className="mb-2 text-ui font-semibold text-ink">Company</legend>
        <Field label="Website">
          <Input name="website" defaultValue={client.website ?? ''} placeholder="acme.com" />
        </Field>
        <Field label="VAT number / OIB" hint="Printed on invoices.">
          <Input name="taxId" defaultValue={client.taxId ?? ''} />
        </Field>
        <Field label="Billing address" hint="Printed on invoices." className="sm:col-span-2">
          <Textarea name="address" rows={2} defaultValue={client.address ?? ''} />
        </Field>
      </fieldset>
      <Field label="Internal notes" hint="Never shown to the client.">
        <Textarea name="notes" rows={3} defaultValue={client.notes ?? ''} />
      </Field>
      <FormMessage error={state.error} />
      <div className="flex justify-end">
        <Button type="submit" variant="primary" disabled={pending}>
          {pending ? 'Saving…' : 'Save client'}
        </Button>
      </div>
    </form>
  );
}

export function EditClientButton({ client }: { client: EditableClient }) {
  return (
    <FormDialog
      label="Edit details"
      icon={<Pencil />}
      variant="secondary"
      title="Edit client"
      className="w-[min(40rem,calc(100vw-2rem))]"
    >
      {(close) => <EditClientForm client={client} onDone={close} />}
    </FormDialog>
  );
}

interface EditableProject {
  id: string;
  name: string;
  description: string | null;
  status: string;
  /** Present only for people who may set it. */
  rate?: { value: string; fallback: string | null };
}

function EditProjectForm({ project, onDone }: { project: EditableProject; onDone: () => void }) {
  const [state, form, pending] = useFormAction(updateProjectAction);
  useRefreshOnSuccess(state);
  useCloseOnSuccess(state, onDone);
  return (
    <form {...form} className="flex flex-col gap-3">
      <input type="hidden" name="projectId" value={project.id} />
      <Field label="Project name">
        <Input name="name" required autoFocus defaultValue={project.name} />
      </Field>
      <Field label="Description">
        <Textarea name="description" rows={3} defaultValue={project.description ?? ''} />
      </Field>
      <Field label="Status">
        <Select name="status" defaultValue={project.status}>
          {['active', 'on_hold', 'completed', 'archived'].map((status) => (
            <option key={status} value={status}>
              {projectStatusLabel(status)}
            </option>
          ))}
        </Select>
      </Field>
      {project.rate ? (
        <Field
          label="Hourly rate"
          hint={
            project.rate.fallback
              ? `Leave blank to use the workspace rate, ${project.rate.fallback}.`
              : 'Used for all time logged on this project.'
          }
        >
          <Input
            name="rate"
            inputMode="decimal"
            autoComplete="off"
            placeholder={project.rate.fallback ?? '0.00'}
            defaultValue={project.rate.value}
            className="tabular"
          />
        </Field>
      ) : null}
      <FormMessage error={state.error} />
      <div className="flex justify-end">
        <Button type="submit" variant="primary" disabled={pending}>
          {pending ? 'Saving…' : 'Save project'}
        </Button>
      </div>
    </form>
  );
}

export function EditProjectButton({ project }: { project: EditableProject }) {
  return (
    <FormDialog label="Edit project" icon={<Pencil />} variant="secondary" title="Edit project">
      {(close) => <EditProjectForm project={project} onDone={close} />}
    </FormDialog>
  );
}

/** Inline: type the role and leave the field (or press Enter) to save it. */
export function MemberTitleInput({
  projectId,
  userId,
  name,
  title,
}: {
  projectId: string;
  userId: string;
  name: string;
  title: string | null;
}) {
  const { run, pending } = useAction();
  const [value, setValue] = useState(title ?? '');
  const save = (): void => {
    if (value.trim() === (title ?? '')) return;
    void run(() =>
      setMemberTitleAction({}, formDataOf({ projectId, userId, title: value.trim() })),
    );
  };
  return (
    <Input
      aria-label={`Role of ${name} on this project`}
      value={value}
      maxLength={60}
      disabled={pending}
      placeholder="Add a role, e.g. Designer"
      onChange={(event) => setValue(event.target.value)}
      onBlur={save}
      onKeyDown={(event) => {
        if (event.key === 'Enter') event.currentTarget.blur();
        if (event.key === 'Escape') setValue(title ?? '');
      }}
      className="h-7 w-full max-w-[14rem] border-transparent bg-transparent px-1.5 text-meta hover:border-line-strong focus:border-accent"
    />
  );
}

function InviteClientForm({
  clientId,
  projects,
  onDone,
}: {
  clientId: string;
  projects: { id: string; name: string; active: boolean }[];
  onDone: () => void;
}) {
  const [state, form, pending] = useFormAction(inviteClientAction);
  useRefreshOnSuccess(state);
  // The message may carry the link to send by hand, so close only on a plain success.
  useCloseOnSuccess(state.message?.includes('/invite/') ? {} : state, onDone);
  return (
    <form {...form} className="flex flex-col gap-4">
      <input type="hidden" name="clientId" value={clientId} />
      <Field label="Email">
        <Input name="email" type="email" required autoFocus placeholder="name@client.com" />
      </Field>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-meta font-medium text-ink-muted">Can see</legend>
        {projects.map((project) => (
          <label key={project.id} className="flex items-center gap-2 text-ui text-ink">
            <Checkbox name="projectIds" value={project.id} defaultChecked={project.active} />
            {project.name}
          </label>
        ))}
        <p className="text-meta text-ink-subtle">
          In the portal they only see documents, tasks and files you share with the client.
        </p>
      </fieldset>
      <FormMessage error={state.error} message={state.message} />
      <div className="flex justify-end">
        <Button type="submit" variant="primary" disabled={pending}>
          {pending ? 'Sending…' : 'Send invitation'}
        </Button>
      </div>
    </form>
  );
}

export function InviteClientButton({
  clientId,
  clientName,
  projects,
  variant = 'secondary',
}: {
  clientId: string;
  clientName: string;
  projects: { id: string; name: string; active: boolean }[];
  variant?: 'primary' | 'secondary';
}) {
  return (
    <FormDialog
      label="Invite client"
      icon={<Mail />}
      variant={variant}
      size="sm"
      title={`Invite someone from ${clientName}`}
      description="They get their own login to the client portal."
    >
      {(close) => <InviteClientForm clientId={clientId} projects={projects} onDone={close} />}
    </FormDialog>
  );
}
