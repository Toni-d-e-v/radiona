'use client';

import { useFormAction } from '@/lib/use-form-action';
import { useEffect, useRef, useState } from 'react';
import * as Ariakit from '@ariakit/react';
import { Building2, CheckSquare, FileText, FolderPlus, Plus, X } from 'lucide-react';
import { createClientAction, createProjectAction } from '@/server/workspace-actions';
import { createTaskAction } from '@/server/task-actions';
import { createPageAction } from '@/server/page-actions';
import {
  Button,
  Field,
  FormMessage,
  Input,
  Menu,
  MenuItem,
  Select,
  Textarea,
} from '@/components/ui';
import { useRefreshOnSuccess } from '@/lib/use-refresh-on-success';
import type { ActionState } from '@/lib/action-state';
import { cn } from '@/lib/cn';

export interface CreateTarget {
  id: string;
  name: string;
  clientName?: string;
}

type Kind = 'client' | 'project' | 'task' | 'doc';

const KINDS: Record<Kind, { label: string; icon: typeof Plus; title: string }> = {
  client: { label: 'New client', icon: Building2, title: 'New client' },
  project: { label: 'New project', icon: FolderPlus, title: 'New project' },
  task: { label: 'New task', icon: CheckSquare, title: 'New task' },
  doc: { label: 'New document', icon: FileText, title: 'New document' },
};

/**
 * One create affordance for the whole app.
 *
 * Creating a project used to require navigating to a client's page first, because
 * the only "New project" button lived there and needed its `clientId` — five
 * clicks to start the thing the product exists to manage. Here the client is
 * just a field, so every create is reachable from every screen.
 */
export function CreateMenu({
  clients,
  projects,
  canCreateClients,
}: {
  clients: CreateTarget[];
  projects: CreateTarget[];
  canCreateClients: boolean;
}) {
  const [kind, setKind] = useState<Kind | null>(null);
  const available: Kind[] = [
    ...(canCreateClients ? (['client', 'project'] as Kind[]) : []),
    ...(projects.length > 0 ? (['task', 'doc'] as Kind[]) : []),
  ];

  if (available.length === 0) return null;

  return (
    <>
      <Menu
        placement="bottom-start"
        trigger={
          <button
            type="button"
            aria-label="Create"
            className="flex size-6 items-center justify-center rounded border border-line bg-surface text-ink-muted transition-colors hover:border-line-strong hover:bg-surface-sunken hover:text-ink"
          >
            <Plus className="size-3.5" aria-hidden />
          </button>
        }
      >
        {available.map((candidate) => {
          const Icon = KINDS[candidate].icon;
          return (
            <MenuItem key={candidate} onClick={() => setKind(candidate)}>
              <Icon aria-hidden />
              {KINDS[candidate].label}
            </MenuItem>
          );
        })}
      </Menu>

      {kind ? (
        <CreateModal title={KINDS[kind].title} onClose={() => setKind(null)}>
          {kind === 'client' ? <NewClientForm onDone={() => setKind(null)} /> : null}
          {kind === 'project' ? (
            <NewProjectForm clients={clients} onDone={() => setKind(null)} />
          ) : null}
          {kind === 'task' ? (
            <NewTaskForm projects={projects} onDone={() => setKind(null)} />
          ) : null}
          {kind === 'doc' ? <NewDocForm projects={projects} onDone={() => setKind(null)} /> : null}
        </CreateModal>
      ) : null}
    </>
  );
}

function CreateModal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <Ariakit.Dialog
      open
      onClose={onClose}
      backdrop={
        <div className="fixed inset-0 z-40 animate-fade-in bg-ink/25 backdrop-blur-[1px]" />
      }
      className={cn(
        'fixed left-1/2 top-1/2 z-50 w-[min(34rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2',
        'animate-pop-in rounded-lg border border-line bg-surface-raised shadow-pop',
      )}
    >
      <div className="flex items-start justify-between gap-3 border-b border-line px-4 py-3">
        <Ariakit.DialogHeading className="text-h3 text-ink">{title}</Ariakit.DialogHeading>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="rounded p-1 text-ink-subtle transition-colors hover:bg-surface-sunken hover:text-ink"
        >
          <X className="size-4" aria-hidden />
        </button>
      </div>
      <div className="p-4">{children}</div>
    </Ariakit.Dialog>
  );
}

/** The menu outlives navigation, so even a redirect has to close it. */
function useCloseOnSuccess(state: ActionState, onDone: () => void): void {
  const done = useRef(onDone);
  useEffect(() => {
    if (state.ok) done.current();
  }, [state]);
}

/** Every create form ends in the same footer, so the commit is always in the same place. */
function Submit({ pending, label }: { pending: boolean; label: string }) {
  return (
    <div className="flex justify-end">
      <Button type="submit" variant="primary" disabled={pending}>
        {pending ? 'Creating…' : label}
      </Button>
    </div>
  );
}

function NewClientForm({ onDone }: { onDone: () => void }) {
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
      <FormMessage error={state.error} />
      <Submit pending={pending} label="Create client" />
    </form>
  );
}

function NewProjectForm({ clients, onDone }: { clients: CreateTarget[]; onDone: () => void }) {
  const [state, form, pending] = useFormAction(createProjectAction);
  useRefreshOnSuccess(state);
  useCloseOnSuccess(state, onDone);

  if (clients.length === 0) {
    return (
      <p className="text-ui text-ink-muted">Projects live under a client. Create a client first.</p>
    );
  }

  return (
    <form {...form} className="flex flex-col gap-3">
      <Field label="Client" hint="Projects live under a client.">
        <Select name="clientId" required autoFocus>
          {clients.map((client) => (
            <option key={client.id} value={client.id}>
              {client.name}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Project name">
        <Input name="name" required placeholder="Website redesign" />
      </Field>
      <Field label="Description">
        <Textarea name="description" rows={3} placeholder="Optional" />
      </Field>
      <FormMessage error={state.error} />
      <Submit pending={pending} label="Create project" />
    </form>
  );
}

function ProjectPicker({ projects }: { projects: CreateTarget[] }) {
  return (
    <Field label="Project">
      <Select name="projectId" required autoFocus>
        {projects.map((project) => (
          <option key={project.id} value={project.id}>
            {project.clientName ? `${project.clientName} · ${project.name}` : project.name}
          </option>
        ))}
      </Select>
    </Field>
  );
}

function NewTaskForm({ projects, onDone }: { projects: CreateTarget[]; onDone: () => void }) {
  const [state, form, pending] = useFormAction(createTaskAction);
  useRefreshOnSuccess(state);
  useCloseOnSuccess(state, onDone);

  return (
    <form {...form} className="flex flex-col gap-3">
      <ProjectPicker projects={projects} />
      <Field label="Task">
        <Input name="title" required placeholder="What needs doing?" />
      </Field>
      <FormMessage error={state.error} />
      <Submit pending={pending} label="Create task" />
    </form>
  );
}

function NewDocForm({ projects, onDone }: { projects: CreateTarget[]; onDone: () => void }) {
  const [state, form, pending] = useFormAction(createPageAction);
  useRefreshOnSuccess(state);
  useCloseOnSuccess(state, onDone);

  return (
    <form {...form} className="flex flex-col gap-3">
      <ProjectPicker projects={projects} />
      <p className="text-meta text-ink-muted">
        Opens an untitled document you can name as you write.
      </p>
      <FormMessage error={state.error} />
      <Submit pending={pending} label="Create document" />
    </form>
  );
}
