'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Receipt } from 'lucide-react';
import { formatMoney } from '@radiona/shared';
import { bulkInvoiceStatusAction } from '@/server/invoice-actions';
import { useFormAction } from '@/lib/use-form-action';
import { useRefreshOnSuccess } from '@/lib/use-refresh-on-success';
import {
  Badge,
  Button,
  DataGrid,
  EmptyState,
  FormMessage,
  Select,
  type Column,
} from '@/components/ui';
import { formatDay, invoiceDisplayStatus, isInvoiceOverdue } from '@/lib/status';
import { cn } from '@/lib/cn';

export interface InvoiceRowItem {
  id: string;
  number: string;
  clientName: string;
  status: string;
  currency: string;
  totalCents: number;
  issueDate: string;
  dueDate: string;
}

type Sort = { key: string; direction: 'asc' | 'desc' };

function compare(a: InvoiceRowItem, b: InvoiceRowItem, key: string): number {
  switch (key) {
    case 'client':
      return a.clientName.localeCompare(b.clientName);
    case 'issued':
      return a.issueDate.localeCompare(b.issueDate);
    case 'due':
      return a.dueDate.localeCompare(b.dueDate);
    case 'total':
      return a.currency.localeCompare(b.currency) || a.totalCents - b.totalCents;
    default:
      return a.number.localeCompare(b.number, 'en', { numeric: true });
  }
}

const COLUMNS: Column<InvoiceRowItem>[] = [
  {
    key: 'client',
    header: 'Client',
    sortable: true,
    mobile: 'primary',
    cell: (i) => (
      <Link href={`/invoices/${i.id}`} className="block truncate hover:underline">
        {i.clientName}
      </Link>
    ),
  },
  {
    key: 'number',
    header: 'Invoice',
    sortable: true,
    mobile: 'meta',
    cell: (i) => (
      <Link
        href={`/invoices/${i.id}`}
        className="tabular font-medium text-accent-ink hover:underline"
      >
        {i.number}
      </Link>
    ),
  },
  {
    key: 'status',
    header: 'Status',
    mobile: 'meta',
    cell: (i) => {
      const display = invoiceDisplayStatus(i.status, i.dueDate);
      return <Badge tone={display.tone}>{display.label}</Badge>;
    },
  },
  {
    key: 'issued',
    header: 'Issued',
    sortable: true,
    hideBelow: 'lg',
    cell: (i) => <span className="tabular text-ink-muted">{formatDay(i.issueDate)}</span>,
  },
  {
    key: 'due',
    header: 'Due',
    sortable: true,
    mobile: 'meta',
    cell: (i) => (
      <span
        className={cn(
          'tabular',
          isInvoiceOverdue(i.status, i.dueDate) ? 'text-danger' : 'text-ink-muted',
        )}
      >
        {formatDay(i.dueDate)}
      </span>
    ),
  },
  {
    key: 'total',
    header: 'Total',
    sortable: true,
    align: 'right',
    mobile: 'meta',
    cell: (i) => (
      <span className="tabular font-medium">{formatMoney(i.totalCents, i.currency)}</span>
    ),
  },
];

/** Invoice list with row selection and bulk status changes. */
export function InvoiceTable({ invoices }: { invoices: InvoiceRowItem[] }) {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [sort, setSort] = useState<Sort>({ key: 'number', direction: 'desc' });
  const [state, form, pending] = useFormAction(bulkInvoiceStatusAction);
  useRefreshOnSuccess(state);

  // A finished bulk change is done with its selection.
  const [handled, setHandled] = useState(state);
  if (handled !== state) {
    setHandled(state);
    if (state.ok) setSelected(new Set());
  }

  const factor = sort.direction === 'asc' ? 1 : -1;
  const rows = [...invoices].sort((a, b) => compare(a, b, sort.key) * factor);
  // Rows filtered out of view must not be changed by a bulk action.
  const chosen = new Set(rows.filter((row) => selected.has(row.id)).map((row) => row.id));

  return (
    <div className="flex min-w-0 flex-col gap-3">
      {chosen.size > 0 ? (
        <form
          {...form}
          className="flex flex-wrap items-center gap-2 rounded-lg border border-accent/40 bg-accent-weak px-3 py-2"
        >
          {[...chosen].map((id) => (
            <input key={id} type="hidden" name="invoiceIds" value={id} />
          ))}
          <span className="mr-auto text-ui font-medium text-ink">{chosen.size} selected</span>
          <Select
            name="status"
            defaultValue="sent"
            aria-label="Change selected invoices"
            className="w-40"
          >
            <option value="draft">Move to draft</option>
            <option value="sent">Mark as sent</option>
            <option value="paid">Mark as paid</option>
            <option value="void">Void</option>
          </Select>
          <Button type="submit" variant="primary" disabled={pending}>
            {pending ? 'Updating…' : 'Update'}
          </Button>
          <Button type="button" variant="ghost" onClick={() => setSelected(new Set())}>
            Clear
          </Button>
        </form>
      ) : null}

      <FormMessage error={state.error} />

      <DataGrid
        rows={rows}
        columns={COLUMNS}
        rowKey={(invoice) => invoice.id}
        rowLabel={(invoice) => invoice.number}
        selection={chosen}
        onSelectionChange={setSelected}
        sort={sort}
        onSortChange={setSort}
        caption="Invoices"
        empty={
          <EmptyState
            icon={Receipt}
            title="No invoices here"
            description="Nothing matches this status and client."
          />
        }
      />
    </div>
  );
}
