import { describe, expect, it } from 'vitest';
import {
  computeTotals,
  formatInvoiceNumber,
  lineAmountCents,
  timeLineAmountCents,
} from './invoicing';

describe('invoice math', () => {
  it('computes a time line amount (minutes at hourly rate)', () => {
    expect(timeLineAmountCents(60, 10000)).toBe(10000); // 1h @ $100
    expect(timeLineAmountCents(90, 10000)).toBe(15000); // 1.5h @ $100
    expect(timeLineAmountCents(20, 9000)).toBe(3000); // 20m @ $90/h = $30
  });

  it('computes a manual line amount', () => {
    expect(lineAmountCents(3, 2500)).toBe(7500);
  });

  it('sums lines and applies tax', () => {
    expect(computeTotals([10000, 5000], 20)).toEqual({
      subtotalCents: 15000,
      taxCents: 3000,
      totalCents: 18000,
    });
  });

  it('rounds tax to the nearest cent', () => {
    expect(computeTotals([333], 8.25)).toEqual({
      subtotalCents: 333,
      taxCents: 27, // 333 * 0.0825 = 27.47 → 27
      totalCents: 360,
    });
  });

  it('handles zero tax', () => {
    expect(computeTotals([100, 200], 0)).toEqual({
      subtotalCents: 300,
      taxCents: 0,
      totalCents: 300,
    });
  });

  it('formats a padded invoice number', () => {
    expect(formatInvoiceNumber(1)).toBe('INV-0001');
    expect(formatInvoiceNumber(1234)).toBe('INV-1234');
  });
});
