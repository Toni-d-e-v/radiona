'use client';

import { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { CURRENCIES } from '@radiona/shared';
import { createManualInvoiceAction } from '@/server/invoice-actions';
import { Button, Field, FormMessage, Input, Select, Textarea } from '@/components/ui';
import { FormDialog } from '@/components/ui/FormDialog';
import { useFormAction } from '@/lib/use-form-action';

interface Line {
  key: number;
  description: string;
  quantity: string;
  unit: string;
}

const blank = (key: number): Line => ({ key, description: '', quantity: '1', unit: '' });

function isoDay(offsetDays: number): string {
  return new Date(Date.now() + offsetDays * 86_400_000).toISOString().slice(0, 10);
}

function NewInvoiceForm({
  clients,
  currency,
}: {
  clients: { id: string; name: string }[];
  currency: string;
}) {
  const [state, form, pending] = useFormAction(createManualInvoiceAction);
  // Controlled, because React resets uncontrolled fields when a submit is rejected
  // and losing every typed line to one bad price would be cruel.
  const [lines, setLines] = useState<Line[]>([blank(0)]);
  const [head, setHead] = useState({
    clientId: clients[0]?.id ?? '',
    currency,
    issueDate: isoDay(0),
    dueDate: isoDay(14),
    tax: '0',
    notes: '',
  });
  const set = (patch: Partial<typeof head>) => setHead((current) => ({ ...current, ...patch }));
  const setLine = (key: number, patch: Partial<Line>) =>
    setLines((current) => current.map((line) => (line.key === key ? { ...line, ...patch } : line)));

  return (
    <form {...form} className="flex max-h-[70vh] flex-col gap-3 overflow-y-auto">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Client">
          <Select
            name="clientId"
            value={head.clientId}
            onChange={(event) => set({ clientId: event.target.value })}
          >
            {clients.map((client) => (
              <option key={client.id} value={client.id}>
                {client.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Currency">
          <Select
            name="currency"
            value={head.currency}
            onChange={(event) => set({ currency: event.target.value })}
          >
            {CURRENCIES.map((code) => (
              <option key={code}>{code}</option>
            ))}
          </Select>
        </Field>
        <Field label="Issue date">
          <Input
            name="issueDate"
            type="date"
            required
            value={head.issueDate}
            onChange={(event) => set({ issueDate: event.target.value })}
          />
        </Field>
        <Field label="Due date">
          <Input
            name="dueDate"
            type="date"
            required
            value={head.dueDate}
            onChange={(event) => set({ dueDate: event.target.value })}
          />
        </Field>
      </div>

      {lines.map((line, index) => (
        <div key={line.key} className="grid grid-cols-[1fr_4.5rem_6rem_2rem] items-end gap-2">
          <Field label={index === 0 ? 'Description' : undefined}>
            <Input
              name="lineDescription"
              aria-label="Line description"
              required
              value={line.description}
              onChange={(event) => setLine(line.key, { description: event.target.value })}
            />
          </Field>
          <Field label={index === 0 ? 'Qty' : undefined}>
            <Input
              name="lineQuantity"
              aria-label="Line quantity"
              type="number"
              min="0.01"
              step="0.01"
              required
              value={line.quantity}
              onChange={(event) => setLine(line.key, { quantity: event.target.value })}
            />
          </Field>
          <Field label={index === 0 ? 'Price' : undefined}>
            <Input
              name="lineUnit"
              aria-label="Line price"
              type="number"
              min="0"
              step="0.01"
              required
              value={line.unit}
              onChange={(event) => setLine(line.key, { unit: event.target.value })}
            />
          </Field>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-label="Remove line"
            disabled={lines.length === 1}
            onClick={() => setLines((current) => current.filter((l) => l.key !== line.key))}
          >
            <X />
          </Button>
        </div>
      ))}
      <div>
        <Button
          type="button"
          size="sm"
          onClick={() =>
            setLines((current) => [
              ...current,
              blank(Math.max(...current.map((line) => line.key)) + 1),
            ])
          }
        >
          <Plus />
          Add line
        </Button>
      </div>

      <Field label="Tax %" className="w-24">
        <Input
          name="tax"
          type="number"
          min="0"
          max="100"
          step="0.01"
          value={head.tax}
          onChange={(event) => set({ tax: event.target.value })}
        />
      </Field>
      <Field label="Notes">
        <Textarea
          name="notes"
          rows={2}
          value={head.notes}
          onChange={(event) => set({ notes: event.target.value })}
        />
      </Field>
      <FormMessage error={state.error} />
      <div className="flex justify-end">
        <Button type="submit" variant="primary" disabled={pending}>
          {pending ? 'Creating…' : 'Create draft'}
        </Button>
      </div>
    </form>
  );
}

export function NewInvoiceButton(props: {
  clients: { id: string; name: string }[];
  currency: string;
}) {
  return (
    <FormDialog label="New invoice" icon={<Plus />} title="New invoice">
      {() => <NewInvoiceForm {...props} />}
    </FormDialog>
  );
}
