import { boolean, index, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { pages } from './pages';
import { projects } from './projects';
import { users } from './users';
import { timestamps } from './_shared';

/**
 * A GitHub repository linked to a project (build-plan Phase 13). Read through the
 * org's GitHub token. With `docs_sync` on, markdown under `docs_path` is mirrored
 * into internal pages beneath `docs_root_page_id`, written as `created_by`.
 * `webhook_secret` is ciphertext (ENCRYPTION_KEY); GitHub signs pushes with it.
 */
export const projectRepos = pgTable(
  'project_repos',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    owner: text('owner').notNull(),
    repo: text('repo').notNull(),
    defaultBranch: text('default_branch').notNull(),
    docsPath: text('docs_path').notNull().default('docs'),
    docsSync: boolean('docs_sync').notNull().default(true),
    webhookSecret: text('webhook_secret').notNull(),
    /** GitHub's id for the webhook radiona created, when it could create one. */
    webhookId: text('webhook_id'),
    docsRootPageId: uuid('docs_root_page_id').references(() => pages.id, {
      onDelete: 'set null',
    }),
    lastSyncedSha: text('last_synced_sha'),
    lastSyncedAt: timestamp('last_synced_at', { withTimezone: true }),
    lastSyncError: text('last_sync_error'),
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
    ...timestamps,
  },
  (table) => [
    index('project_repos_project_id_idx').on(table.projectId),
    uniqueIndex('project_repos_project_repo_idx').on(table.projectId, table.owner, table.repo),
  ],
);

/**
 * Which repository file a synced page mirrors. `path` is the file path in the
 * repo, or a folder path ending in `/` for the page that groups a subfolder.
 * `blob_sha` lets a sync skip files that haven't changed.
 */
export const pageSources = pgTable(
  'page_sources',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    pageId: uuid('page_id')
      .notNull()
      .unique()
      .references(() => pages.id, { onDelete: 'cascade' }),
    projectRepoId: uuid('project_repo_id')
      .notNull()
      .references(() => projectRepos.id, { onDelete: 'cascade' }),
    path: text('path').notNull(),
    blobSha: text('blob_sha'),
    ...timestamps,
  },
  (table) => [uniqueIndex('page_sources_repo_path_idx').on(table.projectRepoId, table.path)],
);
