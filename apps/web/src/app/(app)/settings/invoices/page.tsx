import { redirect } from 'next/navigation';
import { getOrganizationById } from '@radiona/db';
import { canAccess } from '@radiona/shared';
import { InvoiceSettingsForm } from '@/components/settings/InvoiceSettingsForm';
import { requireStaff } from '@/lib/guards';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Invoice settings' };

export default async function InvoiceSettingsPage() {
  const actor = await requireStaff();
  if (!canAccess(actor, { type: 'billing', orgId: actor.orgId }, 'write')) redirect('/settings');
  const org = await getOrganizationById(actor.orgId);

  return (
    <div className="flex flex-col gap-[var(--section-gap)]">
      <p className="text-ui text-ink-muted">What every invoice says about you, and its defaults.</p>
      <InvoiceSettingsForm
        initial={{
          details: org?.invoiceDetails ?? '',
          footer: org?.invoiceFooter ?? '',
          taxPercent: String(Number(org?.invoiceTaxPercent ?? 0)),
          dueDays: String(org?.invoiceDueDays ?? 14),
        }}
        org={{ name: org?.name ?? '', logoUrl: org?.logoUrl ?? null }}
        currency={org?.defaultCurrency ?? 'USD'}
      />
    </div>
  );
}
