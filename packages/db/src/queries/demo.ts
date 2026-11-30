import { sql } from 'drizzle-orm';
import { hashPassword } from '@radiona/shared/auth';
import { users } from '../schema';
import { db } from '../client';

/**
 * Empty every table, for the public demo's nightly reset. Refuses unless the
 * process runs with DEMO_MODE=1: on a real install this would erase everything.
 */
export async function resetAllDataForDemo(): Promise<void> {
  if (process.env.DEMO_MODE !== '1') {
    throw new Error('resetAllDataForDemo refuses to run without DEMO_MODE=1.');
  }
  const rows = await db.execute<{ tablename: string }>(
    sql`select tablename from pg_tables where schemaname = 'public'`,
  );
  const tables = [...rows].map((row) => `"public"."${row.tablename.replace(/"/g, '""')}"`);
  if (tables.length === 0) return;
  await db.execute(sql.raw(`truncate table ${tables.join(', ')} restart identity cascade`));
}

/** A person for the demo, with a known password. Same DEMO_MODE guard. */
export async function createDemoUser(input: {
  orgId: string;
  email: string;
  name: string;
  password: string;
  kind: 'staff' | 'client';
  orgRole: 'owner' | 'admin' | 'member' | null;
}): Promise<{ id: string }> {
  if (process.env.DEMO_MODE !== '1') {
    throw new Error('createDemoUser refuses to run without DEMO_MODE=1.');
  }
  const [row] = await db
    .insert(users)
    .values({
      orgId: input.orgId,
      email: input.email,
      name: input.name,
      passwordHash: await hashPassword(input.password),
      kind: input.kind,
      orgRole: input.orgRole,
    })
    .returning({ id: users.id });
  if (!row) throw new Error('failed to create demo user');
  return row;
}
