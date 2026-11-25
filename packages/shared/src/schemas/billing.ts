import { z } from 'zod';
import { currencySchema } from './settings';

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

export const taxRateSchema = z.coerce
  .number({ message: 'Tax must be a number.' })
  .min(0, 'Tax must be between 0 and 100%.')
  .max(100, 'Tax must be between 0 and 100%.');

const isoDate = z.string().date('Enter a valid date.');
const taskId = z.string().uuid().or(z.literal('')).optional();
const description = z.string().trim().max(500).optional();
const minutes = z.coerce
  .number()
  .int('Enter a whole number of minutes.')
  .min(1, 'Enter how many minutes to log (a whole number above zero).')
  .max(100_000);

export const startTimerSchema = z.object({
  projectId: z.string().uuid(),
  taskId,
  description,
  rate: moneyInputSchema,
});

export const manualEntrySchema = startTimerSchema.extend({
  minutes,
  billable: z.boolean(),
  date: isoDate.or(z.literal('')).optional(),
});

export const updateEntrySchema = z.object({
  entryId: z.string().uuid(),
  description,
  minutes,
  billable: z.boolean(),
  rate: moneyInputSchema,
});

export const invoiceFromProjectSchema = z.object({
  projectId: z.string().uuid(),
  tax: taxRateSchema,
});

export const manualInvoiceSchema = z
  .object({
    clientId: z.string().uuid('Choose a client.'),
    currency: currencySchema,
    issueDate: isoDate,
    dueDate: isoDate,
    tax: taxRateSchema,
    notes: z.string().trim().max(2000).optional(),
    lines: z
      .array(
        z.object({
          description: z.string().trim().min(1, 'Every line needs a description.').max(500),
          quantity: z.coerce.number().positive('Quantity must be above zero.').max(1_000_000),
          unit: moneyInputSchema.refine(
            (v): v is number => v !== null,
            'Every line needs a price.',
          ),
        }),
      )
      .min(1, 'Add at least one line.')
      .max(100),
  })
  .refine((v) => v.dueDate >= v.issueDate, 'The due date can’t be before the issue date.');
