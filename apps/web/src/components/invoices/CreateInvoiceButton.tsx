'use client';

import { useActionState } from 'react';
import { Receipt } from 'lucide-react';
import { createInvoiceFromProjectAction, type ActionState } from '@/server/invoice-actions';
import { Button, Field, FormMessage, Input } from '@/components/ui';

export function CreateInvoiceButton({ projectId }: { projectId: string }) {
  const [state, action, pending] = useActionState(
    createInvoiceFromProjectAction,
    {} as ActionState,
  );

  return (
    <form action={action} className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="projectId" value={projectId} />
      <Field label="Tax %" className="w-24">
        <Input name="tax" type="number" step="0.01" defaultValue="0" className="tabular" />
      </Field>
      <Button type="submit" variant="primary" disabled={pending}>
        <Receipt />
        {pending ? 'Creating…' : 'Invoice billable time'}
      </Button>
      <div className="w-full">
        <FormMessage error={state.error} />
      </div>
    </form>
  );
}
