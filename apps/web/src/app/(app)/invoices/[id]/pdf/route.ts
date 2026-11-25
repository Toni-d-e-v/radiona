import { getInvoiceWithItems, getOrganizationById } from '@radiona/db';
import { canAccess } from '@radiona/shared';
import { getActor } from '@/lib/session';
import { generateInvoicePdf } from '@/lib/invoice-pdf';

/** Export an invoice as a PDF (owner/admin only). */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const actor = await getActor();
  if (!actor) return new Response('Unauthenticated', { status: 401 });
  if (!canAccess(actor, { type: 'billing', orgId: actor.orgId }, 'read')) {
    return new Response('Forbidden', { status: 403 });
  }

  const { id } = await params;
  const data = await getInvoiceWithItems(id);
  if (!data || data.invoice.orgId !== actor.orgId) {
    return new Response('Not found', { status: 404 });
  }

  const org = await getOrganizationById(actor.orgId);
  const pdf = await generateInvoicePdf(data.invoice, data.items, org?.name ?? 'radiona');

  return new Response(new Uint8Array(pdf), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="${data.invoice.number}.pdf"`,
    },
  });
}
