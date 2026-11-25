import { sql } from 'drizzle-orm';
import { boolean, date, index, integer, pgTable, text, uuid } from 'drizzle-orm/pg-core';
import { taskPriority, taskStatus } from './enums';
import { projects } from './projects';
import { users } from './users';
import { timestamps } from './_shared';

/**
 * A task in a project. `client_visible = true` is the gate that exposes a task
 * (read-oriented) to client guests; staff see all tasks in their projects.
 */
export const tasks = pgTable(
  'tasks',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    description: text('description'),
    status: taskStatus('status').notNull().default('todo'),
    priority: taskPriority('priority').notNull().default('medium'),
    assigneeId: uuid('assignee_id').references(() => users.id, { onDelete: 'set null' }),
    dueDate: date('due_date'),
    clientVisible: boolean('client_visible').notNull().default(false),
    sortOrder: integer('sort_order').notNull().default(0),
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
    ...timestamps,
  },
  (table) => [
    index('tasks_project_id_idx').on(table.projectId),
    index('tasks_assignee_id_idx').on(table.assigneeId),
    index('tasks_content_fts_idx').using(
      'gin',
      sql`to_tsvector('english', ${table.title} || ' ' || coalesce(${table.description}, ''))`,
    ),
  ],
);
