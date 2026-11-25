import { z } from 'zod';
import { emailSchema } from './auth';
import { moneyInputSchema } from './money';

const optionalText = (max: number) => z.string().trim().max(max).optional().or(z.literal(''));

/** Currencies offered in the UI. Stored as ISO 4217 codes. */
export const CURRENCIES = ['EUR', 'USD', 'GBP', 'CHF', 'CAD', 'AUD', 'BAM', 'RSD'] as const;
export const currencySchema = z.enum(CURRENCIES);

export const organizationSchema = z.object({
  name: z.string().trim().min(1, 'Organization name is required').max(120),
  defaultCurrency: currencySchema,
  defaultRate: moneyInputSchema,
});

export const brandingSchema = z.object({
  logoUrl: z
    .string()
    .trim()
    .url('Logo must be a full URL')
    .max(500)
    .refine((v) => /^https?:\/\//i.test(v), 'Logo must start with http:// or https://')
    .or(z.literal('')),
  primaryColor: z
    .string()
    .trim()
    .regex(/^#[0-9a-f]{6}$/i, 'Use a hex color such as #4f46e5')
    .or(z.literal('')),
  brandDomain: z
    .string()
    .trim()
    .toLowerCase()
    .regex(
      /^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/,
      'Use a bare domain such as docs.agency.com',
    )
    .or(z.literal('')),
});

export const smtpSchema = z.object({
  host: z.string().trim().max(255),
  port: z.coerce.number().int().min(1).max(65535),
  user: optionalText(255),
  /** Blank keeps the stored password. */
  password: z.string().max(500).optional(),
  from: z.string().trim().max(255),
});

export const userRoleSchema = z.object({
  userId: z.string().uuid(),
  orgRole: z.enum(['admin', 'member']),
});

export const projectInviteSchema = z.object({
  projectId: z.string().uuid(),
  email: emailSchema,
  memberRole: z.enum(['lead', 'member', 'client_guest']),
});

export const commentSchema = z.object({
  entityType: z.enum(['page', 'task']),
  entityId: z.string().uuid(),
  body: z.string().trim().min(1, 'Comment cannot be empty.').max(10_000),
  parentCommentId: z.string().uuid().nullable(),
});
