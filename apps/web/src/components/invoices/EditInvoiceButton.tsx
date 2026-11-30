'use client';

import { useEffect, useState } from 'react';
import { Clock, Pencil, Plus, X } from 'lucide-react';
import { CURRENCIES, computeTotals, formatMoney, lineAmountCents } from '@radiona/shared';
import { updateInvoiceAction } from '@/server/invoice-actions';
import { Button, Field, FormMessage, Input, Select, Textarea } from '@/components/ui';
import { FormDialog } from '@/components/ui/FormDialog';
import { useFormAction } from '@/lib/use-form-action';
import { useRefreshOnSuccess } from '@/lib/use-refresh-on-success';

export interface EditableLine {
  id: string;
  description: string;
  quantity: string;
  unitAmountCents: number;
  /** Billed from tracked time: removing it makes that time billable again. */
  tracked: boolean;
}

export interface EditInvoiceProps {
  invoiceId: string;
  currency: string;
  issueDate: string;
  dueDate: string;
  taxPercent: string;
  notes: string;
  lines: EditableLine[];
}

interface Row {
  key: string;
  id: string;
  description: string;
  quantity: string;
  unit: string;
  tracked: boolean;
}

const cents = (value: number): string => (value / 100).toFixed(2);

function EditInvoiceForm({ close, ...invoice }: EditInvoiceProps & { close: () => void }) {
  const [state, form, pending] = useFormAction(updateInvoiceAction);
  useRefreshOnSuccess(state);
  useEffect(() => {
    if (state.ok) close();
  }, [state, close]);

  const [head, setHead] = useState({
    currency: invoice.currency,
    issueDate: invoice.issueDate,
    dueDate: invoice.dueDate,
    tax: invoice.taxPercent,
    notes: invoice.notes,
  });
  const [rows, setRows] = useState<Row[]>(
    invoice.lines.map((line) => ({
      key: line.id,
      id: line.id,
      description: line.description,
      quantity: String(Number(line.quantity)),
      unit: cents(line.unitAmountCents),
      tracked: line.tracked,
    })),
  );
  const [nextKey, setNextKey] = useState(0);

  const set = (patch: Partial<typeof head>) => setHead((current) => ({ ...current, ...patch }));
  const setRow = (key: string, patch: Partial<Row>) =>
    setRows((current) => current.map((row) => (row.key === key ? { ...row, ...patch } : row)));

  const totals = computeTotals(
    rows.map((row) =>
      lineAmountCents(
        Number(row.quantity) || 0,
        Math.round((Number(row.unit.replace(',', '.')) || 0) * 100),
      ),
    ),
    Number(head.tax) || 0,
  );
  const removedTracked = invoice.lines.filter(
    (line) => line.tracked && !rows.some((row) => row.id === line.id),
  ).length;

  return (
    <form {...form} className="flex flex-col gap-4">
      <input type="hidden" name="invoiceId" value={invoice.invoiceId} />
      <div className="grid gap-3 sm:grid-cols-3">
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
        <Field label="Currency">
          <Select
            name="currency"
            value={head.currency}
            onChange={(event) => set({ currency: event.target.value })}
          >
            {(CURRENCIES as readonly string[]).includes(head.currency) ? null : (
              <option>{head.currency}</option>
            )}
            {CURRENCIES.map((code) => (
              <option key={code}>{code}</option>
            ))}
          </Select>
        </Field>
      </div>

      <div className="flex flex-col gap-2">
        {rows.map((row, index) => (
          <div
            key={row.key}
            className="grid grid-cols-[4.5rem_1fr_2rem] items-end gap-2 sm:grid-cols-[1fr_4.5rem_7rem_2rem]"
          >
            <input type="hidden" name="lineId" value={row.id} />
            <Field
              label={index === 0 ? 'Description' : undefined}
              className="col-span-3 sm:col-span-1"
            >
              <div className="relative">
                <Input
                  name="lineDescription"
                  aria-label="Line description"
                  required
                  value={row.description}
                  className={row.tracked ? 'pl-8' : undefined}
                  onChange={(event) => setRow(row.key, { description: event.target.value })}
                />
                {row.tracked ? (
                  <Clock
                    aria-label="Tracked time"
                    className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-ink-subtle"
                  />
                ) : null}
              </div>
            </Field>
            <Field label={index === 0 ? 'Qty' : undefined}>
              <Input
                name="lineQuantity"
                aria-label="Line quantity"
                type="number"
                min="0.01"
                step="0.01"
                required
                value={row.quantity}
                onChange={(event) => setRow(row.key, { quantity: event.target.value })}
              />
            </Field>
            <Field label={index === 0 ? 'Price' : undefined}>
              <Input
                name="lineUnit"
                aria-label="Line price"
                inputMode="decimal"
                required
                value={row.unit}
                onChange={(event) => setRow(row.key, { unit: event.target.value })}
              />
            </Field>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-label="Remove line"
              disabled={rows.length === 1}
              onClick={() => setRows((current) => current.filter((r) => r.key !== row.key))}
            >
              <X />
            </Button>
          </div>
        ))}
        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            size="sm"
            onClick={() => {
              setRows((current) => [
                ...current,
                {
                  key: `new-${nextKey}`,
                  id: '',
                  description: '',
                  quantity: '1',
                  unit: '',
                  tracked: false,
                },
              ]);
              setNextKey((key) => key + 1);
            }}
          >
            <Plus />
            Add line
          </Button>
          {removedTracked > 0 ? (
            <p className="text-meta text-ink-muted">
              {removedTracked} tracked {removedTracked === 1 ? 'line' : 'lines'} removed. That time
              becomes billable again when you save.
            </p>
          ) : null}
        </div>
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
      <div className="sticky -bottom-4 -mx-4 -mb-4 flex items-center justify-between gap-3 border-t border-line bg-surface-raised px-4 py-3">
        <p className="text-ui text-ink-muted">
          Total with tax{' '}
          <span className="ml-1 tabular text-h3 text-ink">
            {formatMoney(totals.totalCents, head.currency)}
          </span>
        </p>
        <Button type="submit" variant="primary" disabled={pending || rows.length === 0}>
          {pending ? 'Saving…' : 'Save draft'}
        </Button>
      </div>
    </form>
  );
}

export function EditInvoiceButton(props: EditInvoiceProps) {
  return (
    <FormDialog
      label="Edit"
      variant="secondary"
      icon={<Pencil />}
      title="Edit draft"
      className="w-[min(42rem,calc(100vw-2rem))]"
    >
      {(close) => <EditInvoiceForm {...props} close={close} />}
    </FormDialog>
  );
}
