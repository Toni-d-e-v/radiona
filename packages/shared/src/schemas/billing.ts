import { z } from 'zod';
import { parseDuration } from '../duration';
import { moneyInputSchema } from './money';
import { currencySchema } from './settings';

export const taxRateSchema = z.coerce
  .number({ message: 'Tax must be a number.' })
  .min(0, 'Tax must be between 0 and 100%.')
  .max(100, 'Tax must be between 0 and 100%.');

const isoDate = z.string().date('Enter a valid date.');
const taskId = z.string().uuid().or(z.literal('')).optional();
const description = z.string().trim().max(500).optional();
/** "1.5", "1,5", "1:30", "1h 30m" or "90m" → whole minutes. */
const duration = z.string().transform((value, ctx): number => {
  const minutes = parseDuration(value);
  if (minutes === null) {
    ctx.addIssue({ code: 'custom', message: 'Enter the time in hours, like 1.5 or 1:30.' });
    return z.NEVER;
  }
  return minutes;
});

export const startTimerSchema = z.object({
  projectId: z.string().uuid(),
  taskId,
  description,
  rate: moneyInputSchema,
});

export const manualEntrySchema = startTimerSchema.extend({
  minutes: duration,
  billable: z.boolean(),
  date: isoDate.or(z.literal('')).optional(),
});

export const updateEntrySchema = z.object({
  entryId: z.string().uuid(),
  description,
  minutes: duration,
  billable: z.boolean(),
  rate: moneyInputSchema,
});

const invoiceLine = z.object({
  description: z.string().trim().min(1, 'Every line needs a description.').max(500),
  quantity: z.coerce.number().positive('Quantity must be above zero.').max(1_000_000),
  unit: moneyInputSchema.refine((v): v is number => v !== null, 'Every line needs a price.'),
});

export const createInvoiceSchema = z
  .object({
    clientId: z.string().uuid('Choose a client.'),
    currency: currencySchema,
    issueDate: isoDate,
    dueDate: isoDate,
    tax: taxRateSchema,
    notes: z.string().trim().max(2000).optional(),
    lines: z.array(invoiceLine).max(100),
    entryIds: z.array(z.string().uuid()).max(2000, 'That’s too many entries for one invoice.'),
  })
  .refine((v) => v.lines.length + v.entryIds.length > 0, 'Add some tracked time or a line first.')
  .refine((v) => v.dueDate >= v.issueDate, 'The due date can’t be before the issue date.');

/** A draft's header and lines. Lines with an `id` are existing ones kept. */
export const updateInvoiceSchema = z
  .object({
    invoiceId: z.string().uuid(),
    currency: currencySchema,
    issueDate: isoDate,
    dueDate: isoDate,
    tax: taxRateSchema,
    notes: z.string().trim().max(2000).optional(),
    lines: z
      .array(invoiceLine.extend({ id: z.string().uuid().optional() }))
      .min(1, 'An invoice needs at least one line.')
      .max(2100),
  })
  .refine((v) => v.dueDate >= v.issueDate, 'The due date can’t be before the issue date.');
