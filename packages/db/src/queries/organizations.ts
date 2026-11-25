import { eq } from 'drizzle-orm';
import { db } from '../client';
import { organizations } from '../schema';

export type OrganizationRow = typeof organizations.$inferSelect;

export async function getOrganizationById(id: string): Promise<OrganizationRow | undefined> {
  return db.query.organizations.findFirst({ where: eq(organizations.id, id) });
}

export async function updateOrganization(
  id: string,
  patch: Partial<Pick<OrganizationRow, 'name' | 'brandDomain' | 'logoUrl' | 'primaryColor'>>,
): Promise<void> {
  await db
    .update(organizations)
    .set({ ...patch, updatedAt: new Date() })
    .where(eq(organizations.id, id));
}
