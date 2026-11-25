'use client';

import Link from 'next/link';
import { useActionState, useState } from 'react';
import { bulkInvoiceStatusAction } from '@/server/invoice-actions';
import { useRefreshOnSuccess } from '@/lib/use-refresh-on-success';
import type { ActionState } from '@/lib/action-state';
import { formatMoney } from '@radiona/shared';
import {
  Badge,
  Button,
  Checkbox,
  FormMessage,
  Mono,
  Select,
  Table,
  TableFrame,
  TBody,
  TD,
  TH,
  THead,
  TR,
} from '@/components/ui';
import { invoiceDisplayStatus } from '@/lib/status';

export interface InvoiceRowItem {
  id: string;
  number: string;
  clientName: string;
  status: string;
  currency: string;
  totalCents: number;
  dueDate: string;
  archived: boolean;
}

/** Invoice list with row selection and bulk status changes. */
export function InvoiceTable({ invoices }: { invoices: InvoiceRowItem[] }) {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [state, action, pending] = useActionState(bulkInvoiceStatusAction, {} as ActionState);
  useRefreshOnSuccess(state);

  const allSelected = invoices.length > 0 && selected.size === invoices.length;

  function toggle(id: string) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <form action={action} className="flex flex-col gap-3">
      {selected.size > 0 ? (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-accent/30 bg-accent-weak px-3 py-2">
          <span className="text-xs font-medium text-accent">{selected.size} selected</span>
          <Select name="status" defaultValue="sent" className="ml-auto w-36">
            <option value="draft">Move to draft</option>
            <option value="sent">Mark as sent</option>
            <option value="paid">Mark as paid</option>
            <option value="void">Void</option>
          </Select>
          <Button type="submit" variant="primary" size="sm" disabled={pending}>
            {pending ? 'Applying…' : 'Apply'}
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={() => setSelected(new Set())}>
            Clear
          </Button>
        </div>
      ) : null}

      <FormMessage error={state.error} message={state.message} />

      <TableFrame>
        <Table>
          <THead>
            <TR>
              <TH className="w-8">
                <Checkbox
                  aria-label="Select all invoices"
                  checked={allSelected}
                  onChange={() =>
                    setSelected(allSelected ? new Set() : new Set(invoices.map((i) => i.id)))
                  }
                />
              </TH>
              <TH>Number</TH>
              <TH>Client</TH>
              <TH>Status</TH>
              <TH className="text-right">Total</TH>
              <TH>Due</TH>
            </TR>
          </THead>
          <TBody>
            {invoices.map((invoice) => {
              const display = invoiceDisplayStatus(invoice.status, invoice.dueDate);
              return (
                <TR key={invoice.id} className="hover:bg-surface-sunken">
                  <TD>
                    <Checkbox
                      name="invoiceIds"
                      value={invoice.id}
                      checked={selected.has(invoice.id)}
                      onChange={() => toggle(invoice.id)}
                      aria-label={`Select ${invoice.number}`}
                    />
                  </TD>
                  <TD>
                    <Link href={`/invoices/${invoice.id}`} className="hover:underline">
                      <Mono className="text-accent">{invoice.number}</Mono>
                    </Link>
                  </TD>
                  <TD>{invoice.clientName}</TD>
                  <TD>
                    <span className="flex items-center gap-1.5">
                      <Badge tone={display.tone}>{display.label}</Badge>
                      {invoice.archived ? <Badge tone="neutral">Archived</Badge> : null}
                    </span>
                  </TD>
                  <TD className="text-right tabular font-medium">
                    {formatMoney(invoice.totalCents, invoice.currency)}
                  </TD>
                  <TD className="tabular text-ink-muted">{invoice.dueDate}</TD>
                </TR>
              );
            })}
          </TBody>
        </Table>
      </TableFrame>
    </form>
  );
}
