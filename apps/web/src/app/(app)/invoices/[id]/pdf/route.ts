import { getClientById, getImageById, getInvoiceWithItems, getOrganizationById } from '@radiona/db';
import { canAccess } from '@radiona/shared';
import { getActor } from '@/lib/session';
import { getStorage } from '@/lib/storage';
import { generateInvoicePdf } from '@/lib/invoice-pdf';

/** The organization's logo, if it's one pdfkit can draw (PNG or JPEG). */
async function logoFor(logoUrl: string | null): Promise<Buffer | null> {
  const id = /^\/api\/images\/([0-9a-f-]{36})$/.exec(logoUrl ?? '')?.[1];
  if (!id) return null;
  const image = await getImageById(id);
  if (!image || !['image/png', 'image/jpeg'].includes(image.mimeType)) return null;
  return getStorage()
    .get(image.storageKey)
    .catch(() => null);
}

const lines = (text: string | null | undefined): string[] =>
  (text ?? '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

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

  const [org, client] = await Promise.all([
    getOrganizationById(actor.orgId),
    getClientById(data.invoice.clientId),
  ]);
  const pdf = await generateInvoicePdf(data.invoice, data.items, {
    from: {
      name: org?.name ?? 'radiona',
      lines: lines(org?.invoiceDetails),
      logo: await logoFor(org?.logoUrl ?? null),
      accent: org?.primaryColor ?? null,
    },
    to: {
      name: data.invoice.clientName,
      lines: [...lines(client?.address), ...(client?.taxId ? [`VAT / OIB ${client.taxId}`] : [])],
    },
    footer: org?.invoiceFooter ?? null,
  });

  return new Response(new Uint8Array(pdf), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="${data.invoice.number}.pdf"`,
    },
  });
}
