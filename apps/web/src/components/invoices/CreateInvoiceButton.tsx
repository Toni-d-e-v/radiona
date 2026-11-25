'use client';

import { useFormAction } from '@/lib/use-form-action';
import { Receipt } from 'lucide-react';
import { createInvoiceFromProjectAction } from '@/server/invoice-actions';
import { Button, Field, FormMessage, Input } from '@/components/ui';

export function CreateInvoiceButton({ projectId }: { projectId: string }) {
  const [state, form, pending] = useFormAction(createInvoiceFromProjectAction);

  return (
    <form {...form} className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="projectId" value={projectId} />
      <Field label="Tax %" className="w-24">
        <Input
          name="tax"
          type="number"
          min="0"
          max="100"
          step="0.01"
          defaultValue="0"
          className="tabular"
        />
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
