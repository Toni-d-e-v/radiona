import { bigint, boolean, index, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { comments } from './comments';
import { pages } from './pages';
import { projects } from './projects';
import { users } from './users';

/**
 * An uploaded file, addressed by `storage_key` in the storage abstraction
 * (local volume or S3/MinIO). Scoped to a project for access checks.
 */
export const attachments = pgTable(
  'attachments',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    uploaderId: uuid('uploader_id').references(() => users.id, { onDelete: 'set null' }),
    storageKey: text('storage_key').notNull(),
    filename: text('filename').notNull(),
    mimeType: text('mime_type').notNull(),
    sizeBytes: bigint('size_bytes', { mode: 'number' }).notNull(),
    /** Guests may download only files explicitly shared with them. */
    clientVisible: boolean('client_visible').notNull().default(false),
    /**
     * Set for an image placed in a document or attached to a comment. Such a file
     * is readable by whoever may read that document or comment, and is not listed
     * on the project's Files tab.
     */
    pageId: uuid('page_id').references(() => pages.id, { onDelete: 'cascade' }),
    commentId: uuid('comment_id').references(() => comments.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('attachments_project_id_idx').on(table.projectId),
    index('attachments_page_id_idx').on(table.pageId),
    index('attachments_comment_id_idx').on(table.commentId),
  ],
);
