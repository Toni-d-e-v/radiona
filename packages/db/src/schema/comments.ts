import { sql } from 'drizzle-orm';
import { type AnyPgColumn, index, pgTable, text, uuid } from 'drizzle-orm/pg-core';
import { commentEntity } from './enums';
import { projects } from './projects';
import { users } from './users';
import { timestamps } from './_shared';

/**
 * Polymorphic, threaded comments over pages and tasks. `project_id` is
 * denormalized so access checks never need to resolve the parent entity first.
 * Readability/writability follow the parent entity's visibility.
 */
export const comments = pgTable(
  'comments',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    entityType: commentEntity('entity_type').notNull(),
    entityId: uuid('entity_id').notNull(),
    parentCommentId: uuid('parent_comment_id').references((): AnyPgColumn => comments.id, {
      onDelete: 'cascade',
    }),
    authorId: uuid('author_id').references(() => users.id, { onDelete: 'set null' }),
    body: text('body').notNull(),
    ...timestamps,
  },
  (table) => [
    index('comments_entity_idx').on(table.entityType, table.entityId),
    index('comments_project_id_idx').on(table.projectId),
    index('comments_body_fts_idx').using('gin', sql`to_tsvector('english', ${table.body})`),
  ],
);
