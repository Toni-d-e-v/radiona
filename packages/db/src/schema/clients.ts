import { index, pgTable, text, uuid } from 'drizzle-orm/pg-core';
import { organizations } from './organizations';
import { archivedAt, timestamps } from './_shared';

/** A client of the agency. Archived rather than hard-deleted by default. */
export const clients = pgTable(
  'clients',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orgId: uuid('org_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    logoUrl: text('logo_url'),
    contactName: text('contact_name'),
    contactEmail: text('contact_email'),
    /** Internal notes; never shown to the client. */
    notes: text('notes'),
    /** What the client does, in a sentence or two. */
    description: text('description'),
    contactPhone: text('contact_phone'),
    website: text('website'),
    /** Billing address, as printed on invoices. */
    address: text('address'),
    /** VAT number / OIB, as printed on invoices. */
    taxId: text('tax_id'),
    archivedAt,
    ...timestamps,
  },
  (table) => [index('clients_org_id_idx').on(table.orgId)],
);
