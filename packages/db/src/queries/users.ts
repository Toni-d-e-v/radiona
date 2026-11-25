import { and, asc, eq, sql } from 'drizzle-orm';
import { db } from '../client';
import { users } from '../schema';

export type UserRow = typeof users.$inferSelect;

/**
 * Staff in the org, for assignee pickers and filters that span projects. Client
 * users are excluded — a guest is never an assignee.
 */
export async function listOrgStaff(orgId: string): Promise<{ id: string; name: string }[]> {
  return db
    .select({ id: users.id, name: users.name })
    .from(users)
    .where(and(eq(users.orgId, orgId), eq(users.kind, 'staff')))
    .orderBy(asc(users.name));
}

/** Case-insensitive email lookup (email column is citext). */
export async function getUserByEmail(email: string): Promise<UserRow | undefined> {
  return db.query.users.findFirst({ where: eq(users.email, email) });
}

export async function getUserById(id: string): Promise<UserRow | undefined> {
  return db.query.users.findFirst({ where: eq(users.id, id) });
}

/** True when the instance has no users yet — gates first-run signup. */
export async function instanceHasNoUsers(): Promise<boolean> {
  const [row] = await db.select({ count: sql<number>`count(*)::int` }).from(users);
  return (row?.count ?? 0) === 0;
}

export async function setUserPassword(userId: string, passwordHash: string): Promise<void> {
  await db.update(users).set({ passwordHash, updatedAt: new Date() }).where(eq(users.id, userId));
}

export async function touchLastLogin(userId: string): Promise<void> {
  await db.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, userId));
}
