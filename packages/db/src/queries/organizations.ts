import { eq } from 'drizzle-orm';
import { db } from '../client';
import { organizations, orgSettings } from '../schema';

export type OrganizationRow = typeof organizations.$inferSelect;

export async function getOrganizationById(id: string): Promise<OrganizationRow | undefined> {
  return db.query.organizations.findFirst({ where: eq(organizations.id, id) });
}

export async function updateOrganization(
  id: string,
  patch: Partial<
    Pick<
      OrganizationRow,
      | 'name'
      | 'brandDomain'
      | 'logoUrl'
      | 'primaryColor'
      | 'defaultCurrency'
      | 'defaultRateCents'
      | 'invoiceDetails'
      | 'invoiceFooter'
      | 'invoiceTaxPercent'
      | 'invoiceDueDays'
    >
  >,
): Promise<void> {
  await db
    .update(organizations)
    .set({ ...patch, updatedAt: new Date() })
    .where(eq(organizations.id, id));
}

/** Single-tenant: the domain public pages are served under, if any. */
export async function getBrandDomain(): Promise<string | null> {
  const row = await db.query.organizations.findFirst({ columns: { brandDomain: true } });
  return row?.brandDomain ?? null;
}

export type OrgSettingsRow = typeof orgSettings.$inferSelect;

export async function getOrgSettings(orgId?: string): Promise<OrgSettingsRow | undefined> {
  return db.query.orgSettings.findFirst(
    orgId ? { where: eq(orgSettings.orgId, orgId) } : undefined,
  );
}

/** `smtpPass` must already be ciphertext; absent keeps the stored value. */
export async function updateSmtpSettings(
  orgId: string,
  patch: {
    smtpHost: string | null;
    smtpPort: number;
    smtpUser: string | null;
    smtpFrom: string | null;
    smtpPass?: string | null;
  },
): Promise<void> {
  await db
    .insert(orgSettings)
    .values({ orgId, ...patch })
    .onConflictDoUpdate({ target: orgSettings.orgId, set: { ...patch, updatedAt: new Date() } });
}

/** `s3SecretKey` must already be ciphertext; absent keeps the stored value. */
export async function updateStorageSettings(
  orgId: string,
  patch: {
    storageDriver: 'local' | 's3';
    s3Endpoint: string | null;
    s3Region: string | null;
    s3Bucket: string | null;
    s3AccessKey: string | null;
    s3SecretKey?: string | null;
  },
): Promise<void> {
  await db
    .insert(orgSettings)
    .values({ orgId, ...patch })
    .onConflictDoUpdate({ target: orgSettings.orgId, set: { ...patch, updatedAt: new Date() } });
}
