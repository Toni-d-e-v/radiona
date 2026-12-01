'use client';

import { useEffect, useState } from 'react';
import * as Ariakit from '@ariakit/react';
import { X } from 'lucide-react';
import { formatMoney } from '@radiona/shared';
import { invoicesForPageAction, type InvoiceChoice } from '@/server/embed-actions';
import { Badge } from '@/components/ui';
import { invoiceStatusLabel } from '@/lib/status';

/** Choose one of the client's invoices to place in the document. */
export function InvoicePicker({
  pageId,
  onPick,
  onClose,
}: {
  pageId: string;
  onPick: (invoiceId: string) => void;
  onClose: () => void;
}) {
  const [invoices, setInvoices] = useState<InvoiceChoice[] | null>(null);
  useEffect(() => {
    let live = true;
    void invoicesForPageAction(pageId).then((list) => {
      if (live) setInvoices(list);
    });
    return () => {
      live = false;
    };
  }, [pageId]);

  return (
    <Ariakit.Dialog
      open
      onClose={onClose}
      backdrop={<div className="fixed inset-0 z-40 animate-fade-in bg-scrim/60" />}
      className="fixed left-1/2 top-1/2 z-50 flex max-h-[calc(100dvh-2rem)] w-[min(32rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 flex-col animate-pop-in rounded-lg border border-line bg-surface-raised shadow-pop"
    >
      <div className="flex items-start justify-between gap-3 border-b border-line px-4 py-3">
        <div>
          <Ariakit.DialogHeading className="font-display text-h3 font-semibold text-ink">
            Invoice
          </Ariakit.DialogHeading>
          <p className="mt-0.5 text-xs text-ink-muted">
            On client pages the client sees it once it’s sent.
          </p>
        </div>
        <Ariakit.DialogDismiss
          className="rounded p-1 text-ink-subtle transition-colors hover:bg-surface-sunken hover:text-ink"
          aria-label="Close"
        >
          <X className="size-4" />
        </Ariakit.DialogDismiss>
      </div>
      <ul className="min-h-0 overflow-y-auto p-2" aria-label="Invoices">
        {invoices === null ? <li className="p-2 text-ui text-ink-muted">Loading…</li> : null}
        {invoices?.length === 0 ? (
          <li className="p-2 text-ui text-ink-muted">This client has no invoices yet.</li>
        ) : null}
        {invoices?.map((invoice) => (
          <li key={invoice.id}>
            <button
              type="button"
              onClick={() => onPick(invoice.id)}
              className="flex w-full items-center gap-3 rounded-md px-2.5 py-2 text-left hover:bg-surface-sunken"
            >
              <span className="font-mono text-ui text-ink">{invoice.number}</span>
              <Badge>{invoiceStatusLabel(invoice.status)}</Badge>
              <span className="ml-auto text-ui text-ink tabular">
                {formatMoney(invoice.totalCents, invoice.currency)}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </Ariakit.Dialog>
  );
}
