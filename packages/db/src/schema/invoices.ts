import {
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';
import { invoiceStatus } from './enums';
import { organizations } from './organizations';
import { clients } from './clients';
import { projects } from './projects';
import { archivedAt, timestamps } from './_shared';

/** An invoice document. `number` is unique per org. All money is integer cents. */
export const invoices = pgTable(
  'invoices',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orgId: uuid('org_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    clientId: uuid('client_id')
      .notNull()
      .references(() => clients.id, { onDelete: 'restrict' }),
    projectId: uuid('project_id').references(() => projects.id, { onDelete: 'set null' }),
    number: text('number').notNull(),
    status: invoiceStatus('status').notNull().default('draft'),
    currency: text('currency').notNull().default('USD'),
    issueDate: date('issue_date').notNull(),
    dueDate: date('due_date').notNull(),
    subtotalCents: integer('subtotal_cents').notNull().default(0),
    taxCents: integer('tax_cents').notNull().default(0),
    /** The rate the tax was computed at. Null on invoices from before it was stored. */
    taxPercent: numeric('tax_percent', { precision: 5, scale: 2 }),
    totalCents: integer('total_cents').notNull().default(0),
    notes: text('notes'),
    archivedAt,
    ...timestamps,
  },
  (table) => [
    unique('invoices_org_number_unique').on(table.orgId, table.number),
    index('invoices_client_id_idx').on(table.clientId),
  ],
);

/**
 * A line on an invoice. `source_time_entry_ids` records which time entries were
 * rolled up (null for manual lines). `amount_cents = round(quantity *
 * unit_amount_cents)` is computed at creation.
 */
export const invoiceLineItems = pgTable(
  'invoice_line_items',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    invoiceId: uuid('invoice_id')
      .notNull()
      .references(() => invoices.id, { onDelete: 'cascade' }),
    description: text('description').notNull(),
    quantity: numeric('quantity', { precision: 12, scale: 2 }).notNull().default('1'),
    unitAmountCents: integer('unit_amount_cents').notNull().default(0),
    amountCents: integer('amount_cents').notNull().default(0),
    sourceTimeEntryIds: jsonb('source_time_entry_ids'),
    /** Order on the invoice. Lines from before it existed are all 0. */
    position: integer('position').notNull().default(0),
  },
  (table) => [index('invoice_line_items_invoice_id_idx').on(table.invoiceId)],
);
