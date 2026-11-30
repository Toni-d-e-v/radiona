import { formatMoney } from '@radiona/shared';
import { formatDay } from '@/lib/status';
import { cn } from '@/lib/cn';

export interface InvoiceDocumentData {
  number: string;
  issueDate: string;
  dueDate: string;
  currency: string;
  subtotalCents: number;
  taxCents: number;
  totalCents: number;
  notes: string | null;
  overdue?: boolean;
  from: { name: string; logoUrl: string | null; details: string | null; footer: string | null };
  to: { name: string; address: string | null; taxId: string | null; href?: string };
  items: {
    id: string;
    description: string;
    quantity: string;
    unitAmountCents: number;
    amountCents: number;
  }[];
}

/** "10.00" → "10", "1.50" → "1.5". */
const quantity = (value: string): string => String(Number(value));

/** The tax rate, recovered from the stored amounts for the label. */
function taxRate(subtotal: number, tax: number): string | null {
  if (subtotal === 0 || tax === 0) return null;
  return `${Number(((tax / subtotal) * 100).toFixed(2))}%`;
}

/**
 * The invoice as the client receives it. Used for the invoice page and for the
 * live preview in settings, so what you configure is what you get.
 */
export function InvoiceDocument({
  invoice,
  className,
}: {
  invoice: InvoiceDocumentData;
  className?: string;
}) {
  const money = (cents: number): string => formatMoney(cents, invoice.currency);
  const rate = taxRate(invoice.subtotalCents, invoice.taxCents);

  return (
    <article
      className={cn(
        'overflow-hidden rounded-lg border border-line bg-surface text-ui text-ink',
        className,
      )}
    >
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-line p-5">
        <div className="flex min-w-0 items-center gap-3">
          {invoice.from.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={invoice.from.logoUrl}
              alt=""
              className="h-10 w-auto max-w-[10rem] object-contain"
            />
          ) : null}
          <span className="text-h3 [overflow-wrap:anywhere]">{invoice.from.name}</span>
        </div>
        <div className="text-right">
          <p className="text-meta text-ink-muted">Invoice</p>
          <p className="text-h3 tabular">{invoice.number}</p>
        </div>
      </header>

      <dl className="grid grid-cols-2 gap-x-6 gap-y-4 border-b border-line p-5 sm:grid-cols-4">
        <div className="col-span-2 min-w-0 sm:col-span-1">
          <dt className="text-meta text-ink-muted">From</dt>
          <dd className="mt-0.5 whitespace-pre-line font-medium [overflow-wrap:anywhere]">
            {invoice.from.name}
            {invoice.from.details ? (
              <span className="block font-normal text-ink-muted">{invoice.from.details}</span>
            ) : null}
          </dd>
        </div>
        <div className="col-span-2 min-w-0 sm:col-span-1">
          <dt className="text-meta text-ink-muted">Bill to</dt>
          <dd className="mt-0.5 font-medium [overflow-wrap:anywhere]">
            {invoice.to.href ? (
              <a href={invoice.to.href} className="hover:underline">
                {invoice.to.name}
              </a>
            ) : (
              invoice.to.name
            )}
            {invoice.to.address ? (
              <span className="block whitespace-pre-line font-normal text-ink-muted">
                {invoice.to.address}
              </span>
            ) : null}
            {invoice.to.taxId ? (
              <span className="block font-normal text-ink-muted">VAT / OIB {invoice.to.taxId}</span>
            ) : null}
          </dd>
        </div>
        <div>
          <dt className="text-meta text-ink-muted">Issued</dt>
          <dd className="mt-0.5 font-medium tabular">{formatDay(invoice.issueDate)}</dd>
        </div>
        <div>
          <dt className="text-meta text-ink-muted">Due</dt>
          <dd className={cn('mt-0.5 font-medium tabular', invoice.overdue && 'text-danger')}>
            {formatDay(invoice.dueDate)}
          </dd>
        </div>
      </dl>

      <div className="hidden sm:block">
        <table className="w-full border-collapse tabular">
          <thead>
            <tr className="border-b border-line text-label text-ink-muted">
              <th className="py-2.5 pl-5 pr-3 text-left font-medium">Description</th>
              <th className="px-3 py-2.5 text-right font-medium">Qty</th>
              <th className="px-3 py-2.5 text-right font-medium">Price</th>
              <th className="py-2.5 pl-3 pr-5 text-right font-medium">Amount</th>
            </tr>
          </thead>
          <tbody>
            {invoice.items.map((item) => (
              <tr key={item.id} className="border-b border-line last:border-b-0">
                <td className="py-2.5 pl-5 pr-3 [overflow-wrap:anywhere]">{item.description}</td>
                <td className="px-3 py-2.5 text-right text-ink-muted">{quantity(item.quantity)}</td>
                <td className="whitespace-nowrap px-3 py-2.5 text-right text-ink-muted">
                  {money(item.unitAmountCents)}
                </td>
                <td className="whitespace-nowrap py-2.5 pl-3 pr-5 text-right font-medium">
                  {money(item.amountCents)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="divide-y divide-line sm:hidden">
        {invoice.items.map((item) => (
          <li key={item.id} className="flex items-start justify-between gap-4 px-5 py-3">
            <span className="min-w-0 [overflow-wrap:anywhere]">
              {item.description}
              <span className="block text-meta text-ink-muted">
                {quantity(item.quantity)} × {money(item.unitAmountCents)}
              </span>
            </span>
            <span className="shrink-0 tabular font-medium">{money(item.amountCents)}</span>
          </li>
        ))}
      </ul>

      {/* The rule spans the card; only the totals sit to the right. */}
      <div className="border-t border-line">
        <dl className="ml-auto flex w-full max-w-xs flex-col gap-2 px-5 py-4">
          <div className="flex justify-between gap-4">
            <dt className="text-ink-muted">Subtotal</dt>
            <dd className="tabular">{money(invoice.subtotalCents)}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-ink-muted">Tax{rate ? ` (${rate})` : ''}</dt>
            <dd className="tabular">{money(invoice.taxCents)}</dd>
          </div>
          <div className="mt-1 flex items-baseline justify-between gap-4 border-t border-line pt-3">
            <dt className="font-semibold">Total</dt>
            <dd className="text-h2 tabular">{money(invoice.totalCents)}</dd>
          </div>
        </dl>
      </div>

      {invoice.notes || invoice.from.footer ? (
        <footer className="flex flex-col gap-3 border-t border-line p-5">
          {invoice.notes ? (
            <div>
              <p className="text-meta text-ink-muted">Notes</p>
              <p className="mt-0.5 whitespace-pre-line">{invoice.notes}</p>
            </div>
          ) : null}
          {invoice.from.footer ? (
            <p className="whitespace-pre-line text-meta text-ink-muted">{invoice.from.footer}</p>
          ) : null}
        </footer>
      ) : null}
    </article>
  );
}
