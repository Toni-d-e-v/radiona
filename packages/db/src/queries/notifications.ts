import { and, desc, eq, inArray, isNull, sql } from 'drizzle-orm';
import { isUuid } from '@radiona/shared';
import { db } from '../client';
import { notifications, users } from '../schema';

export type NotificationRow = typeof notifications.$inferSelect;
export type NotificationType = NotificationRow['type'];

export interface CreateNotificationInput {
  userId: string;
  type: NotificationType;
  title: string;
  body?: string;
  link?: string;
}

export async function createNotification(input: CreateNotificationInput): Promise<void> {
  await db.insert(notifications).values({
    userId: input.userId,
    type: input.type,
    title: input.title,
    body: input.body ?? null,
    link: input.link ?? null,
  });
}

export async function listNotifications(userId: string): Promise<NotificationRow[]> {
  return db
    .select()
    .from(notifications)
    .where(eq(notifications.userId, userId))
    .orderBy(desc(notifications.createdAt))
    .limit(50);
}

export async function unreadNotificationCount(userId: string): Promise<number> {
  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(notifications)
    .where(and(eq(notifications.userId, userId), isNull(notifications.readAt)));
  return row?.count ?? 0;
}

export async function markNotificationRead(id: string, userId: string): Promise<void> {
  await db
    .update(notifications)
    .set({ readAt: new Date() })
    .where(and(eq(notifications.id, id), eq(notifications.userId, userId)));
}

export async function markAllNotificationsRead(userId: string): Promise<void> {
  await db
    .update(notifications)
    .set({ readAt: new Date() })
    .where(and(eq(notifications.userId, userId), isNull(notifications.readAt)));
}

/** Resolve emails to user rows within an org (for @-mention notifications). */
export async function usersByEmails(
  orgId: string,
  emails: string[],
): Promise<{ id: string; email: string; name: string }[]> {
  if (emails.length === 0) return [];
  const rows = await db
    .select({ id: users.id, email: users.email, name: users.name })
    .from(users)
    .where(eq(users.orgId, orgId));
  const wanted = new Set(emails.map((e) => e.toLowerCase()));
  return rows.filter((r) => wanted.has(r.email.toLowerCase()));
}

/** Users of this org among the given ids; anyone else's id is ignored. */
export async function usersByIds(
  orgId: string,
  ids: string[],
): Promise<{ id: string; email: string; name: string }[]> {
  const valid = ids.filter(isUuid);
  if (valid.length === 0) return [];
  return db
    .select({ id: users.id, email: users.email, name: users.name })
    .from(users)
    .where(and(eq(users.orgId, orgId), inArray(users.id, valid)));
}
