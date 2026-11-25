'use client';

import { useActionState, useEffect } from 'react';
import { BookmarkPlus, Wand2 } from 'lucide-react';
import {
  createFromTemplateAction,
  saveTemplateAction,
  type ActionState,
} from '@/server/template-actions';
import { Button, Field, FormMessage, Input, Select } from '@/components/ui';
import { FormDialog } from '@/components/ui/FormDialog';
import { useRefreshOnSuccess } from '@/lib/use-refresh-on-success';

function SaveTemplateForm({ projectId, onDone }: { projectId: string; onDone?: () => void }) {
  const [state, action, pending] = useActionState(saveTemplateAction, {} as ActionState);
  useRefreshOnSuccess(state);
  useEffect(() => {
    if (state.ok) onDone?.();
  }, [state.ok, onDone]);

  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="projectId" value={projectId} />
      <p className="text-sm text-ink-muted">
        Captures this project’s page tree and task set as a reusable blueprint.
      </p>
      <Field label="Template name">
        <Input name="name" placeholder="Website project" required autoFocus />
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
      size="sm"
      title="Save as template"
    >
      {(close) => <SaveTemplateForm projectId={projectId} onDone={close} />}
    </FormDialog>
  );
}

function CreateFromTemplateForm({
  clientId,
  templates,
  onDone,
}: {
  clientId: string;
  templates: { id: string; name: string }[];
  onDone?: () => void;
}) {
  const [state, action, pending] = useActionState(createFromTemplateAction, {} as ActionState);
  useRefreshOnSuccess(state);
  useEffect(() => {
    if (state.ok) onDone?.();
  }, [state.ok, onDone]);

  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="clientId" value={clientId} />
      <Field label="Template">
        <Select name="templateId" required autoFocus>
          {templates.map((template) => (
            <option key={template.id} value={template.id}>
              {template.name}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="New project name">
        <Input name="name" required />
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
  templates: { id: string; name: string }[];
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
        <CreateFromTemplateForm clientId={clientId} templates={templates} onDone={close} />
      )}
    </FormDialog>
  );
}
