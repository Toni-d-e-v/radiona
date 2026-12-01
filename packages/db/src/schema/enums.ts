import { pgEnum } from 'drizzle-orm/pg-core';

// Enums per build-plan.md §4. Kept in one file so both the schema and
// packages/shared can agree on the exact set of values.

export const userKind = pgEnum('user_kind', ['staff', 'client']);

export const orgRole = pgEnum('org_role', ['owner', 'admin', 'member']);

export const memberRole = pgEnum('member_role', ['lead', 'member', 'client_guest']);

export const projectStatus = pgEnum('project_status', [
  'active',
  'on_hold',
  'completed',
  'archived',
]);

export const pageVisibility = pgEnum('page_visibility', [
  'private',
  'internal',
  'client',
  'public',
]);

export const taskStatus = pgEnum('task_status', ['todo', 'in_progress', 'blocked', 'done']);

export const taskPriority = pgEnum('task_priority', ['low', 'medium', 'high', 'urgent']);

export const commentEntity = pgEnum('comment_entity', ['page', 'task']);

export const invoiceStatus = pgEnum('invoice_status', ['draft', 'sent', 'paid', 'void']);

export const apiTokenScope = pgEnum('api_token_scope', ['read', 'write']);

export const notificationType = pgEnum('notification_type', [
  'mention',
  'assignment',
  'comment',
  'invite',
  'invoice',
  'system',
]);
