import {
  boolean,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';
import { memberRole, projectStatus } from './enums';
import { clients } from './clients';
import { users } from './users';
import { timestamps } from './_shared';

/** A project under a client. `slug` is unique per client. */
export const projects = pgTable(
  'projects',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    clientId: uuid('client_id')
      .notNull()
      .references(() => clients.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    slug: text('slug').notNull(),
    description: text('description'),
    status: projectStatus('status').notNull().default('active'),
    coverImageUrl: text('cover_image_url'),
    /** Overrides the organization's default hourly rate. */
    rateCents: integer('rate_cents'),
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
    ...timestamps,
  },
  (table) => [
    unique('projects_client_slug_unique').on(table.clientId, table.slug),
    index('projects_client_id_idx').on(table.clientId),
  ],
);

/**
 * Junction of users ↔ projects with a per-project role. `client_guest` rows are
 * the ONLY way a `kind = client` user reaches any data.
 */
export const projectMembers = pgTable(
  'project_members',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    role: memberRole('role').notNull(),
    /** What this person does on the project ("Designer"). Display only: `role` grants access. */
    title: text('title'),
    /** Grants for role `member` (leads and admins always have all). See MemberGrants. */
    canEdit: boolean('can_edit').notNull().default(true),
    canShare: boolean('can_share').notNull().default(true),
    canDelete: boolean('can_delete').notNull().default(true),
    canSeeTime: boolean('can_see_time').notNull().default(true),
    canInvite: boolean('can_invite').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    unique('project_members_project_user_unique').on(table.projectId, table.userId),
    index('project_members_user_id_idx').on(table.userId),
  ],
);

/**
 * Staff assigned to a whole client: on every one of its projects, including
 * projects created later (createProject adds them). The access itself still
 * lives in project_members, so every check stays per project; this row is the
 * standing assignment. Owners and admins see every client anyway.
 */
export const clientMembers = pgTable(
  'client_members',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    clientId: uuid('client_id')
      .notNull()
      .references(() => clients.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    /** `lead` or `member` on each of the client's projects. */
    role: memberRole('role').notNull(),
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
    ...timestamps,
  },
  (table) => [
    unique('client_members_client_user_unique').on(table.clientId, table.userId),
    index('client_members_user_id_idx').on(table.userId),
  ],
);
