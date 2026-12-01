import { escapeHtml, formatMoney } from '@radiona/shared';
import { formatDay, formatMinutes, invoiceStatusLabel } from './status';

/**
 * HTML for invoices and time reports placed in documents. Pure and shared: the
 * server fills these into rendered pages (public, portal, print), and the editor
 * shows the very same markup, so what the author sees is what a reader gets.
 * Every value is escaped; the data has already been cut to what the viewer may see.
 */

export interface InvoiceEmbedData {
  /** `client`: the client's own view; same invoice, no link into the staff app. */
  view: 'full' | 'client';
  id: string;
  number: string;
  status: string;
  clientName: string;
  issueDate: string;
  dueDate: string;
  currency: string;
  items: { description: string; quantity: string; amountCents: number }[];
  subtotalCents: number;
  taxCents: number;
  totalCents: number;
}

export interface TimeReportData {
  /** `client`: hour totals only; no people, no rates. */
  view: 'full' | 'client';
  from: string;
  to: string;
  groupBy: 'task' | 'user';
  billableOnly: boolean;
  rows: { label: string; totalMinutes: number; billableMinutes: number }[];
  totalMinutes: number;
  billableMinutes: number;
}

export function embedPlaceholderHtml(kind: 'invoice' | 'time', reason: string): string {
  const title = kind === 'invoice' ? 'Invoice' : 'Time report';
  return `<div class="radiona-embed radiona-embed-empty"><p class="radiona-embed-title">${title}</p><p>${escapeHtml(reason)}</p></div>`;
}

export function invoiceEmbedHtml(data: InvoiceEmbedData): string {
  const money = (cents: number) => escapeHtml(formatMoney(cents, data.currency));
  const title =
    data.view === 'full'
      ? `<a href="/invoices/${escapeHtml(data.id)}">Invoice ${escapeHtml(data.number)}</a>`
      : `Invoice ${escapeHtml(data.number)}`;
  const rows = data.items
    .map(
      (item) =>
        `<tr><td>${escapeHtml(item.description)}</td><td class="num">${escapeHtml(String(Number(item.quantity)))}</td><td class="num">${money(item.amountCents)}</td></tr>`,
    )
    .join('');
  const tax =
    data.taxCents > 0
      ? `<tr><td colspan="2">Tax</td><td class="num">${money(data.taxCents)}</td></tr>`
      : '';
  return [
    '<div class="radiona-embed radiona-embed-invoice">',
    `<div class="radiona-embed-head"><p class="radiona-embed-title">${title}</p>`,
    `<span class="radiona-embed-status" data-status="${escapeHtml(data.status)}">${escapeHtml(invoiceStatusLabel(data.status))}</span></div>`,
    `<p class="radiona-embed-meta">${escapeHtml(data.clientName)} · issued ${escapeHtml(formatDay(data.issueDate))} · due ${escapeHtml(formatDay(data.dueDate))}</p>`,
    '<table><thead><tr><th>Item</th><th class="num">Qty</th><th class="num">Amount</th></tr></thead>',
    `<tbody>${rows}</tbody><tfoot>`,
    tax
      ? `<tr><td colspan="2">Subtotal</td><td class="num">${money(data.subtotalCents)}</td></tr>${tax}`
      : '',
    `<tr class="total"><td colspan="2">Total</td><td class="num">${money(data.totalCents)}</td></tr>`,
    '</tfoot></table></div>',
  ].join('');
}

export function timeReportHtml(data: TimeReportData): string {
  const range =
    data.from && data.to
      ? `${formatDay(data.from)} – ${formatDay(data.to)}`
      : data.from
        ? `Since ${formatDay(data.from)}`
        : data.to
          ? `Until ${formatDay(data.to)}`
          : 'All time';
  const showBillable = !data.billableOnly;
  const head = `<tr><th>${data.groupBy === 'user' ? 'Person' : 'Task'}</th><th class="num">Hours</th>${showBillable ? '<th class="num">Billable</th>' : ''}</tr>`;
  const line = (label: string, total: number, billable: number, cls = '') =>
    `<tr${cls ? ` class="${cls}"` : ''}><td>${escapeHtml(label)}</td><td class="num">${escapeHtml(formatMinutes(total))}</td>${showBillable ? `<td class="num">${escapeHtml(formatMinutes(billable))}</td>` : ''}</tr>`;
  const body = data.rows
    .map((row) => line(row.label, row.totalMinutes, row.billableMinutes))
    .join('');
  const empty =
    data.rows.length === 0 && data.totalMinutes === 0
      ? '<p class="radiona-embed-meta">No time logged in this period.</p>'
      : '';
  return [
    '<div class="radiona-embed radiona-embed-time">',
    `<div class="radiona-embed-head"><p class="radiona-embed-title">Time report</p><span class="radiona-embed-meta">${escapeHtml(range)}${data.billableOnly ? ' · billable only' : ''}</span></div>`,
    empty ||
      `<table><thead>${head}</thead><tbody>${body}</tbody><tfoot>${line('Total', data.totalMinutes, data.billableMinutes, 'total')}</tfoot></table>`,
    '</div>',
  ].join('');
}

/** What the shared schema renders for an embed block, before it is filled in. */
const PLACEHOLDER =
  /<div class="radiona-embed" data-radiona-embed="(invoice|time)"([^>]*)>[^<]*<\/div>/g;

export function findEmbedPlaceholders(
  html: string,
): { kind: 'invoice' | 'time'; attrs: Record<string, string> }[] {
  return [...html.matchAll(PLACEHOLDER)].map(([, kind, raw]) => {
    const attrs: Record<string, string> = {};
    for (const [, key, value] of (raw ?? '').matchAll(/data-([\w-]+)="([^"]*)"/g)) {
      if (key) attrs[key] = (value ?? '').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
    }
    return { kind: kind === 'invoice' ? 'invoice' : 'time', attrs };
  });
}

/** Swap each placeholder, in order, for its filled-in HTML. */
export function replaceEmbedPlaceholders(html: string, rendered: string[]): string {
  let index = 0;
  return html.replace(PLACEHOLDER, () => rendered[index++] ?? '');
}
