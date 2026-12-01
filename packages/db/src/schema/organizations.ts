import { integer, numeric, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { timestamps } from './_shared';

/**
 * The agency itself. Single-tenant: an instance has exactly one organization
 * row. Modeled as a table for branding + potential future multi-workspace.
 */
export const organizations = pgTable('organizations', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  brandDomain: text('brand_domain'),
  logoUrl: text('logo_url'),
  primaryColor: text('primary_color'),
  defaultCurrency: text('default_currency').notNull().default('USD'),
  /** Hourly rate for time logged without one, in the default currency. */
  defaultRateCents: integer('default_rate_cents'),
  /** Your details on invoices: address, VAT number, IBAN… one per line. */
  invoiceDetails: text('invoice_details'),
  /** Printed at the foot of every invoice, e.g. payment instructions. */
  invoiceFooter: text('invoice_footer'),
  invoiceTaxPercent: numeric('invoice_tax_percent', { precision: 5, scale: 2 })
    .notNull()
    .default('0'),
  invoiceDueDays: integer('invoice_due_days').notNull().default(14),
  ...timestamps,
});

/**
 * SMTP, storage + secrets, one row keyed to the org. `smtp_pass` holds ciphertext
 * (encrypted at rest with ENCRYPTION_KEY); it is never returned to clients.
 */
export const orgSettings = pgTable('org_settings', {
  orgId: uuid('org_id')
    .primaryKey()
    .references(() => organizations.id, { onDelete: 'cascade' }),
  smtpHost: text('smtp_host'),
  smtpPort: integer('smtp_port'),
  smtpUser: text('smtp_user'),
  smtpPass: text('smtp_pass'),
  smtpFrom: text('smtp_from'),
  /** 'local' | 's3'; null falls back to STORAGE_DRIVER. `s3_secret_key` is ciphertext. */
  storageDriver: text('storage_driver'),
  s3Endpoint: text('s3_endpoint'),
  s3Region: text('s3_region'),
  s3Bucket: text('s3_bucket'),
  s3AccessKey: text('s3_access_key'),
  s3SecretKey: text('s3_secret_key'),
  /** GitHub token (ciphertext) used to read linked repositories. Owner-only. */
  githubToken: text('github_token'),
  /** The GitHub login the token belongs to, shown in settings. */
  githubLogin: text('github_login'),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});
