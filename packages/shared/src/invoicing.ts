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
  const value = (cents / 100).toFixed(2);
  return `${currency} ${value}`;
}

/** Next per-org invoice number, zero-padded (e.g. INV-0001). */
export function formatInvoiceNumber(sequence: number): string {
  return `INV-${String(sequence).padStart(4, '0')}`;
}
