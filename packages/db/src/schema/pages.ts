import { sql } from 'drizzle-orm';
import {
  type AnyPgColumn,
  boolean,
  customType,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { pageVisibility } from './enums';
import { projects } from './projects';
import { users } from './users';
import { archivedAt, timestamps } from './_shared';

/** Raw Yjs binary state persisted separately from the render snapshot. */
const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType() {
    return 'bytea';
  },
});

/**
 * A block-editor document. `content` is the derived BlockNote snapshot (drives
 * public render); `content_text` is its plaintext (drives full-text search).
 * Both are written on collab store — never trusted from the client directly.
 * Pages nest via `parent_id` (self-reference).
 */
export const pages = pgTable(
  'pages',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    parentId: uuid('parent_id').references((): AnyPgColumn => pages.id, { onDelete: 'cascade' }),
    title: text('title').notNull().default('Untitled'),
    icon: text('icon'),
    content: jsonb('content'),
    contentText: text('content_text'),
    visibility: pageVisibility('visibility').notNull().default('internal'),
    publicSlug: text('public_slug').unique(),
    publicPasswordHash: text('public_password_hash'),
    publicExpiresAt: timestamp('public_expires_at', { withTimezone: true }),
    published: boolean('published').notNull().default(false),
    sortOrder: integer('sort_order').notNull().default(0),
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
    archivedAt,
    ...timestamps,
  },
  (table) => [
    index('pages_project_id_idx').on(table.projectId),
    index('pages_parent_id_idx').on(table.parentId),
    // Full-text search over the derived plaintext.
    index('pages_content_fts_idx').using(
      'gin',
      sql`to_tsvector('english', coalesce(${table.contentText}, ''))`,
    ),
  ],
);

/**
 * Yjs document persistence, one row per page. Kept apart from `pages.content`
 * so the authoritative CRDT state and the render snapshot never contend.
 */
export const pageDocs = pgTable('page_docs', {
  pageId: uuid('page_id')
    .primaryKey()
    .references(() => pages.id, { onDelete: 'cascade' }),
  state: bytea('state'),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});
