import { index, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { apiTokenScope } from './enums';
import { organizations } from './organizations';
import { users } from './users';
import { timestamps } from './_shared';

/**
 * Personal API tokens for `/api/v1` and the MCP endpoint. A token acts as its
 * user with every normal permission check; `read` tokens can't change anything.
 * Only the SHA-256 of the token is stored; `prefix` is its first characters, so
 * people can tell their tokens apart. A password change does not revoke tokens;
 * revoking does.
 */
export const apiTokens = pgTable(
  'api_tokens',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orgId: uuid('org_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    tokenHash: text('token_hash').notNull().unique(),
    prefix: text('prefix').notNull(),
    scope: apiTokenScope('scope').notNull().default('write'),
    lastUsedAt: timestamp('last_used_at', { withTimezone: true }),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    ...timestamps,
  },
  (table) => [index('api_tokens_user_id_idx').on(table.userId)],
);
