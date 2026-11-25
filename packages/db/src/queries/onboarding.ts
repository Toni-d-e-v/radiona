import { sql } from 'drizzle-orm';
import { hashPassword } from '@radiona/shared/auth';
import { db } from '../client';
import { organizations, orgSettings, users } from '../schema';
import type { UserRow } from './users';

export interface FirstRunInput {
  orgName: string;
  name: string;
  email: string;
  password: string;
}

/**
 * First-run bootstrap: creates the single organization and its first user as
 * `owner`. Wrapped in a transaction so a half-created instance can never exist.
 * Returns null when the instance already has a user.
 */
export async function createOrgWithOwner(input: FirstRunInput): Promise<UserRow | null> {
  const passwordHash = await hashPassword(input.password);

  return db.transaction(async (tx) => {
    // Two simultaneous first-run signups must not both become owner.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('radiona:first-run'))`);
    const existing = await tx.query.users.findFirst({ columns: { id: true } });
    if (existing) return null;

    const [org] = await tx.insert(organizations).values({ name: input.orgName }).returning();
    if (!org) throw new Error('failed to create organization');

    await tx.insert(orgSettings).values({ orgId: org.id });

    const [owner] = await tx
      .insert(users)
      .values({
        orgId: org.id,
        email: input.email,
        passwordHash,
        name: input.name,
        kind: 'staff',
        orgRole: 'owner',
      })
      .returning();
    if (!owner) throw new Error('failed to create owner');

    return owner;
  });
}
