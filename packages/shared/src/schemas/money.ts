import { z } from 'zod';

/** "12.50" or "12,50" → 1250 cents; blank → null. */
export const moneyInputSchema = z
  .string()
  .trim()
  .transform((value, ctx): number | null => {
    if (!value) return null;
    const normalized = value.replace(',', '.');
    if (!/^\d{1,7}(\.\d{1,2})?$/.test(normalized)) {
      ctx.addIssue({ code: 'custom', message: 'Amounts must be positive, like 80 or 80.50.' });
      return z.NEVER;
    }
    return Math.round(Number.parseFloat(normalized) * 100);
  });
