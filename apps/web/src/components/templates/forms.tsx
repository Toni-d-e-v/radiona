'use client';

import { useFormAction } from '@/lib/use-form-action';
import { useEffect } from 'react';
import { BookmarkPlus, Plus, Wand2 } from 'lucide-react';
import { createFromTemplateAction, saveTemplateAction } from '@/server/template-actions';
import { Button, Field, FormMessage, Input, Select, Textarea } from '@/components/ui';
import { FormDialog } from '@/components/ui/FormDialog';
import { useRefreshOnSuccess } from '@/lib/use-refresh-on-success';

type Option = { id: string; name: string };

function SaveTemplateForm({
  projectId,
  projects,
  onDone,
}: {
  /** Fixed when saving from inside a project; otherwise one is picked. */
  projectId?: string;
  projects?: Option[];
  onDone?: () => void;
}) {
  const [state, form, pending] = useFormAction(saveTemplateAction);
  useRefreshOnSuccess(state);
  useEffect(() => {
    if (state.ok) onDone?.();
  }, [state, onDone]);

  return (
    <form {...form} className="flex flex-col gap-3">
      {projects ? (
        <Field label="Copy from project">
          <Select name="projectId" required autoFocus>
            {projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.name}
              </option>
            ))}
          </Select>
        </Field>
      ) : (
        <input type="hidden" name="projectId" value={projectId} />
      )}
      <Field label="Template name">
        <Input name="name" placeholder="Website project" required autoFocus={!projects} />
      </Field>
      <Field label="Description">
        <Textarea name="description" rows={2} placeholder="Optional" />
      </Field>
      <FormMessage error={state.error} message={state.message} />
      <div className="flex justify-end">
        <Button type="submit" variant="primary" disabled={pending}>
          {pending ? 'Saving…' : 'Save template'}
        </Button>
      </div>
    </form>
  );
}

export function SaveTemplateButton({ projectId }: { projectId: string }) {
  return (
    <FormDialog
      label="Save as template"
      icon={<BookmarkPlus />}
      variant="secondary"
      title="Save as template"
      description="Copies this project’s documents and tasks. The project itself doesn’t change."
    >
      {(close) => <SaveTemplateForm projectId={projectId} onDone={close} />}
    </FormDialog>
  );
}

export function NewTemplateButton({ projects }: { projects: Option[] }) {
  return (
    <FormDialog
      label="New template"
      icon={<Plus />}
      title="New template"
      description="Copies a project’s documents and tasks. The project itself doesn’t change."
    >
      {(close) => <SaveTemplateForm projects={projects} onDone={close} />}
    </FormDialog>
  );
}

function CreateFromTemplateForm({
  clients,
  templates,
  onDone,
}: {
  clients: Option[];
  templates: Option[];
  onDone?: () => void;
}) {
  const [state, form, pending] = useFormAction(createFromTemplateAction);
  useRefreshOnSuccess(state);
  useEffect(() => {
    if (state.ok) onDone?.();
  }, [state, onDone]);

  return (
    <form {...form} className="flex flex-col gap-3">
      {templates.length === 1 ? (
        <input type="hidden" name="templateId" value={templates[0]?.id} />
      ) : (
        <Field label="Template">
          <Select name="templateId" required autoFocus>
            {templates.map((option) => (
              <option key={option.id} value={option.id}>
                {option.name}
              </option>
            ))}
          </Select>
        </Field>
      )}
      {clients.length === 1 ? (
        <input type="hidden" name="clientId" value={clients[0]?.id} />
      ) : (
        <Field label="Client">
          <Select name="clientId" required autoFocus>
            {clients.map((option) => (
              <option key={option.id} value={option.id}>
                {option.name}
              </option>
            ))}
          </Select>
        </Field>
      )}
      <Field label="New project name">
        <Input
          name="name"
          required
          placeholder="Website redesign"
          autoFocus={templates.length === 1 && clients.length === 1}
        />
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

export function NewFromTemplateButton({
  clientId,
  templates,
}: {
  clientId: string;
  templates: Option[];
}) {
  if (templates.length === 0) return null;
  return (
    <FormDialog
      label="From template"
      icon={<Wand2 />}
      variant="secondary"
      title="New project from template"
    >
      {(close) => (
        <CreateFromTemplateForm
          clients={[{ id: clientId, name: '' }]}
          templates={templates}
          onDone={close}
        />
      )}
    </FormDialog>
  );
}

export function UseTemplateButton({ template, clients }: { template: Option; clients: Option[] }) {
  return (
    <FormDialog
      label="Use template"
      variant="secondary"
      ariaLabel={`Use template ${template.name}`}
      title={`New project from ${template.name}`}
    >
      {(close) => (
        <CreateFromTemplateForm clients={clients} templates={[template]} onDone={close} />
      )}
    </FormDialog>
  );
}
