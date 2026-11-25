import { boolean, index, integer, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { projects } from './projects';
import { tasks } from './tasks';
import { users } from './users';
import { timestamps } from './_shared';

/**
 * A tracked interval. `ended_at = null` marks a running timer. Billable entries
 * with a `rate_cents` roll up into invoice line items; `invoiced = true` once
 * they have been billed.
 */
export const timeEntries = pgTable(
  'time_entries',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    taskId: uuid('task_id').references(() => tasks.id, { onDelete: 'set null' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    description: text('description'),
    minutes: integer('minutes').notNull().default(0),
    startedAt: timestamp('started_at', { withTimezone: true }).notNull(),
    endedAt: timestamp('ended_at', { withTimezone: true }),
    billable: boolean('billable').notNull().default(true),
    rateCents: integer('rate_cents'),
    invoiced: boolean('invoiced').notNull().default(false),
    ...timestamps,
  },
  (table) => [
    index('time_entries_project_id_idx').on(table.projectId),
    index('time_entries_user_id_idx').on(table.userId),
    index('time_entries_task_id_idx').on(table.taskId),
  ],
);
