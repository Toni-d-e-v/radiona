import { isUuid } from '@radiona/shared';
import { and, asc, eq, inArray, sql } from 'drizzle-orm';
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
  if (!isUuid(id)) return undefined;
  return db.query.users.findFirst({ where: eq(users.id, id) });
}

/** True when the instance has no users yet — gates first-run signup. */
export async function instanceHasNoUsers(): Promise<boolean> {
  const [row] = await db.select({ count: sql<number>`count(*)::int` }).from(users);
  return (row?.count ?? 0) === 0;
}

/** Changing a password also signs out every existing session. */
export async function setUserPassword(userId: string, passwordHash: string): Promise<void> {
  await db
    .update(users)
    .set({
      passwordHash,
      sessionVersion: sql`${users.sessionVersion} + 1`,
      updatedAt: new Date(),
    })
    .where(eq(users.id, userId));
}

export async function touchLastLogin(userId: string): Promise<void> {
  await db.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, userId));
}

export interface OrgUserItem {
  id: string;
  name: string;
  email: string;
  kind: UserRow['kind'];
  orgRole: UserRow['orgRole'];
  lastLoginAt: Date | null;
  avatarUrl: string | null;
}

export async function listOrgUsers(orgId: string): Promise<OrgUserItem[]> {
  return db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      kind: users.kind,
      orgRole: users.orgRole,
      lastLoginAt: users.lastLoginAt,
      avatarUrl: users.avatarUrl,
    })
    .from(users)
    .where(eq(users.orgId, orgId))
    .orderBy(asc(users.kind), asc(users.name));
}

export async function listOrgAdmins(
  orgId: string,
): Promise<{ id: string; name: string; email: string }[]> {
  return db
    .select({ id: users.id, name: users.name, email: users.email })
    .from(users)
    .where(and(eq(users.orgId, orgId), inArray(users.orgRole, ['owner', 'admin'])));
}

export async function setUserOrgRole(userId: string, orgRole: 'admin' | 'member'): Promise<void> {
  await db.update(users).set({ orgRole, updatedAt: new Date() }).where(eq(users.id, userId));
}

/** Fields a person may change about themselves. */
export async function updateUserProfile(
  userId: string,
  patch: { name?: string; avatarUrl?: string | null; emailNotifications?: boolean },
): Promise<void> {
  await db
    .update(users)
    .set({ ...patch, updatedAt: new Date() })
    .where(eq(users.id, userId));
}
