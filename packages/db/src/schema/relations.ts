import { relations } from 'drizzle-orm';
import { organizations, orgSettings } from './organizations';
import { users } from './users';
import { clients } from './clients';
import { projects, projectMembers } from './projects';
import { pages, pageDocs } from './pages';
import { tasks } from './tasks';
import { comments } from './comments';
import { attachments } from './attachments';
import { timeEntries } from './time';
import { invoices, invoiceLineItems } from './invoices';
import { notifications } from './notifications';

export const organizationsRelations = relations(organizations, ({ one, many }) => ({
  settings: one(orgSettings, { fields: [organizations.id], references: [orgSettings.orgId] }),
  users: many(users),
  clients: many(clients),
}));

export const usersRelations = relations(users, ({ one, many }) => ({
  org: one(organizations, { fields: [users.orgId], references: [organizations.id] }),
  memberships: many(projectMembers),
  notifications: many(notifications),
}));

export const clientsRelations = relations(clients, ({ one, many }) => ({
  org: one(organizations, { fields: [clients.orgId], references: [organizations.id] }),
  projects: many(projects),
}));

export const projectsRelations = relations(projects, ({ one, many }) => ({
  client: one(clients, { fields: [projects.clientId], references: [clients.id] }),
  members: many(projectMembers),
  pages: many(pages),
  tasks: many(tasks),
  comments: many(comments),
  attachments: many(attachments),
  timeEntries: many(timeEntries),
}));

export const projectMembersRelations = relations(projectMembers, ({ one }) => ({
  project: one(projects, { fields: [projectMembers.projectId], references: [projects.id] }),
  user: one(users, { fields: [projectMembers.userId], references: [users.id] }),
}));

export const pagesRelations = relations(pages, ({ one, many }) => ({
  project: one(projects, { fields: [pages.projectId], references: [projects.id] }),
  parent: one(pages, {
    fields: [pages.parentId],
    references: [pages.id],
    relationName: 'page_tree',
  }),
  children: many(pages, { relationName: 'page_tree' }),
  doc: one(pageDocs, { fields: [pages.id], references: [pageDocs.pageId] }),
}));

export const tasksRelations = relations(tasks, ({ one }) => ({
  project: one(projects, { fields: [tasks.projectId], references: [projects.id] }),
  assignee: one(users, { fields: [tasks.assigneeId], references: [users.id] }),
}));

export const commentsRelations = relations(comments, ({ one }) => ({
  project: one(projects, { fields: [comments.projectId], references: [projects.id] }),
  author: one(users, { fields: [comments.authorId], references: [users.id] }),
}));

export const invoicesRelations = relations(invoices, ({ one, many }) => ({
  client: one(clients, { fields: [invoices.clientId], references: [clients.id] }),
  lineItems: many(invoiceLineItems),
}));

export const invoiceLineItemsRelations = relations(invoiceLineItems, ({ one }) => ({
  invoice: one(invoices, { fields: [invoiceLineItems.invoiceId], references: [invoices.id] }),
}));
