import { boolean, index, integer, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { orgRole, userKind } from './enums';
import { organizations } from './organizations';
import { citext, timestamps } from './_shared';

/**
 * Every human in the instance — staff and client guests alike.
 *
 * - `kind = staff` users carry an `org_role`; `kind = client` users have
 *   `org_role = null` and reach data only via project_members (client_guest).
 * - `password_hash` is null for invited users who have not set a password yet.
 * - `email` is citext, so lookups/uniqueness are case-insensitive.
 */
export const users = pgTable(
  'users',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orgId: uuid('org_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    email: citext('email').notNull().unique(),
    passwordHash: text('password_hash'),
    name: text('name').notNull(),
    avatarUrl: text('avatar_url'),
    kind: userKind('kind').notNull(),
    orgRole: orgRole('org_role'),
    /** Bumped on password change; a session minted under an older value is dead. */
    sessionVersion: integer('session_version').notNull().default(0),
    /** In-app notifications always; this controls the email copy. */
    emailNotifications: boolean('email_notifications').notNull().default(true),
    lastLoginAt: timestamp('last_login_at', { withTimezone: true }),
    ...timestamps,
  },
  (table) => [index('users_org_id_idx').on(table.orgId)],
);
