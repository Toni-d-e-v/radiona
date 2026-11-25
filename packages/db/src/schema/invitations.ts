import { index, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { memberRole, orgRole } from './enums';
import { organizations } from './organizations';
import { projects } from './projects';
import { users } from './users';
import { citext } from './_shared';

/**
 * An emailed invitation. A project-scoped invite carries `project_id` +
 * `member_role`; a staff org-level invite carries `org_role`. `token` is the
 * single-use secret embedded in the invite link.
 */
export const invitations = pgTable(
  'invitations',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orgId: uuid('org_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    projectId: uuid('project_id').references(() => projects.id, { onDelete: 'cascade' }),
    email: citext('email').notNull(),
    memberRole: memberRole('member_role'),
    orgRole: orgRole('org_role'),
    token: text('token').notNull().unique(),
    invitedBy: uuid('invited_by').references(() => users.id, { onDelete: 'set null' }),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    acceptedAt: timestamp('accepted_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('invitations_email_idx').on(table.email)],
);
