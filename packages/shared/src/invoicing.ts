/**
 * Invoice math. All money is integer cents; all rounding happens here so the
 * DB and PDF always agree. Rates are per hour.
 */

/** Amount in cents for `minutes` worked at an hourly `rateCents`. */
export function timeLineAmountCents(minutes: number, rateCents: number): number {
  return Math.round((minutes / 60) * rateCents);
}

/** Amount in cents for a manual line: quantity × unit amount. */
export function lineAmountCents(quantity: number, unitAmountCents: number): number {
  return Math.round(quantity * unitAmountCents);
}

export interface InvoiceTotals {
  subtotalCents: number;
  taxCents: number;
  totalCents: number;
}

/** Sum line amounts, apply a tax percentage (e.g. 20 for 20%). */
export function computeTotals(lineAmountsCents: number[], taxRatePercent: number): InvoiceTotals {
  const subtotalCents = lineAmountsCents.reduce((sum, n) => sum + n, 0);
  const taxCents = Math.round((subtotalCents * taxRatePercent) / 100);
  return { subtotalCents, taxCents, totalCents: subtotalCents + taxCents };
}

/** Format cents as a currency string (display only). */
export function formatMoney(cents: number, currency = 'USD'): string {
  const amount = cents / 100;
  try {
    return new Intl.NumberFormat('en', { style: 'currency', currency }).format(amount);
  } catch {
    // Not an ISO code. Never let one bad row take down a page of invoices.
    const value = amount.toLocaleString('en', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    return `${currency} ${value}`;
  }
}

/** Next per-org invoice number, zero-padded (e.g. INV-0001). */
export function formatInvoiceNumber(sequence: number): string {
  return `INV-${String(sequence).padStart(4, '0')}`;
}

export type InvoiceStatusName = 'draft' | 'sent' | 'paid' | 'void';

/**
 * Legal status moves. Void is terminal: voiding returns the billed time to the
 * unbilled pool, so un-voiding could bill the same hours twice. Duplicate it
 * instead.
 */
export const INVOICE_TRANSITIONS: Record<InvoiceStatusName, readonly InvoiceStatusName[]> = {
  draft: ['sent', 'void'],
  sent: ['paid', 'draft', 'void'],
  paid: ['sent'],
  void: [],
};

export function canTransitionInvoice(from: InvoiceStatusName, to: InvoiceStatusName): boolean {
  return INVOICE_TRANSITIONS[from].includes(to);
}

/** The next number after the highest one in use — never a count, which collides after a delete. */
export function nextInvoiceSequence(existing: readonly string[]): number {
  let highest = 0;
  for (const number of existing) {
    const match = /^INV-(\d+)$/.exec(number);
    if (match?.[1]) highest = Math.max(highest, Number.parseInt(match[1], 10));
  }
  return highest + 1;
}
