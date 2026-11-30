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

export const invoiceSettingsSchema = z.object({
  details: z.string().trim().max(1000),
  footer: z.string().trim().max(1000),
  taxPercent: z.coerce
    .number({ message: 'Tax must be a number.' })
    .min(0, 'Tax must be between 0 and 100%.')
    .max(100, 'Tax must be between 0 and 100%.'),
  dueDays: z.coerce
    .number({ message: 'Payment term must be a number of days.' })
    .int('Payment term must be whole days.')
    .min(0, 'Payment term can’t be negative.')
    .max(365, 'Payment term can be up to 365 days.'),
});

/** Where uploads live. The S3 fields are only required for S3. Blank secret keeps the saved one. */
export const storageSchema = z
  .object({
    driver: z.enum(['local', 's3']),
    endpoint: z
      .string()
      .trim()
      .max(500)
      .refine(
        (v) => v === '' || /^https?:\/\/[^\s]+$/.test(v),
        'Use a URL like https://s3.example.com',
      )
      .optional()
      .or(z.literal('')),
    region: optionalText(100),
    bucket: optionalText(255),
    accessKey: optionalText(255),
    secretKey: z.string().max(500).optional(),
  })
  .refine((v) => v.driver !== 's3' || Boolean(v.bucket), {
    message: 'Enter the bucket name.',
    path: ['bucket'],
  })
  .refine((v) => v.driver !== 's3' || Boolean(v.accessKey), {
    message: 'Enter the access key.',
    path: ['accessKey'],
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

export const memberTitleSchema = z.object({
  projectId: z.string().uuid(),
  userId: z.string().uuid(),
  title: z.string().trim().max(60, 'Keep the role under 60 characters.'),
});

export const clientInviteSchema = z.object({
  clientId: z.string().uuid(),
  email: emailSchema,
  projectIds: z.array(z.string().uuid()).min(1, 'Choose at least one project.').max(50),
});

export const projectInviteSchema = z.object({
  projectId: z.string().uuid(),
  email: emailSchema,
  memberRole: z.enum(['lead', 'member', 'client_guest']),
});

export const commentSchema = z.object({
  entityType: z.enum(['page', 'task']),
  entityId: z.string().uuid(),
  /** May be empty when the comment carries images; the action checks that. */
  body: z.string().trim().max(10_000),
  parentCommentId: z.string().uuid().nullable(),
});
