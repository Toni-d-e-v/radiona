import { notFound, redirect } from 'next/navigation';
import {
  Archive,
  ArchiveRestore,
  Ban,
  Copy,
  Download,
  MoreHorizontal,
  Trash2,
  Undo2,
} from 'lucide-react';
import { getClientById, getInvoiceWithItems, getOrganizationById } from '@radiona/db';
import { canAccess } from '@radiona/shared';
import { requireStaff } from '@/lib/guards';
import {
  archiveInvoiceAction,
  deleteInvoiceAction,
  duplicateInvoiceAction,
  setInvoiceStatusAction,
} from '@/server/invoice-actions';
import { ActionForm } from '@/components/ui/ActionForm';
import {
  ActionMenuItem,
  AppPage,
  Badge,
  Button,
  Menu,
  MenuSeparator,
  PageHeader,
} from '@/components/ui';
import { EditInvoiceButton } from '@/components/invoices/EditInvoiceButton';
import { InvoiceDocument } from '@/components/invoices/InvoiceDocument';
import { SetCrumbs } from '@/components/shell/chrome';
import { invoiceDisplayStatus, isInvoiceOverdue } from '@/lib/status';

export const dynamic = 'force-dynamic';

type InvoiceStatus = 'draft' | 'sent' | 'paid' | 'void';

/** The one obvious next step. Everything else lives in the menu. */
const NEXT_STEP: Record<InvoiceStatus, { label: string; status: InvoiceStatus } | null> = {
  draft: { label: 'Mark as sent', status: 'sent' },
  sent: { label: 'Mark as paid', status: 'paid' },
  paid: null,
  void: null,
};

const STEP_BACK: Record<InvoiceStatus, { label: string; status: InvoiceStatus } | null> = {
  draft: null,
  sent: { label: 'Move back to draft', status: 'draft' },
  paid: { label: 'Mark as unpaid', status: 'sent' },
  // Terminal: voiding released the billed time. Duplicate it to start again.
  void: null,
};

export default async function InvoiceDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requireStaff();
  if (!canAccess(actor, { type: 'billing', orgId: actor.orgId }, 'read')) redirect('/dashboard');
  const { id } = await params;

  const [data, org] = await Promise.all([
    getInvoiceWithItems(id),
    getOrganizationById(actor.orgId),
  ]);
  if (!data || data.invoice.orgId !== actor.orgId) notFound();
  const { invoice, items } = data;
  const client = await getClientById(invoice.clientId);
  const next = NEXT_STEP[invoice.status];
  const back = STEP_BACK[invoice.status];
  const display = invoiceDisplayStatus(invoice.status, invoice.dueDate);
  const overdue = isInvoiceOverdue(invoice.status, invoice.dueDate);
  const archived = invoice.archivedAt !== null;
  // Older invoices didn't store their rate; recover it from the amounts.
  const taxPercent =
    invoice.taxPercent ??
    (invoice.subtotalCents > 0
      ? ((invoice.taxCents / invoice.subtotalCents) * 100).toFixed(2)
      : '0');

  return (
    <AppPage className="max-w-[56rem]">
      <SetCrumbs crumbs={[{ label: 'Invoices', href: '/invoices' }, { label: invoice.number }]} />
      <PageHeader
        title={`Invoice ${invoice.number}`}
        meta={
          <>
            <Badge tone={display.tone}>{display.label}</Badge>
            {archived ? <Badge tone="neutral">Archived</Badge> : null}
          </>
        }
        actions={
          <>
            <Button asChild>
              <a href={`/invoices/${invoice.id}/pdf`} target="_blank" rel="noreferrer">
                <Download />
                PDF
              </a>
            </Button>
            {invoice.status === 'draft' && !archived ? (
              <EditInvoiceButton
                invoiceId={invoice.id}
                currency={invoice.currency}
                issueDate={invoice.issueDate}
                dueDate={invoice.dueDate}
                taxPercent={String(Number(taxPercent))}
                notes={invoice.notes ?? ''}
                lines={items.map((item) => ({
                  id: item.id,
                  description: item.description,
                  quantity: item.quantity,
                  unitAmountCents: item.unitAmountCents,
                  tracked: Array.isArray(item.sourceTimeEntryIds),
                }))}
              />
            ) : null}
            {next ? (
              <ActionForm action={setInvoiceStatusAction}>
                <input type="hidden" name="invoiceId" value={invoice.id} />
                <input type="hidden" name="status" value={next.status} />
                <Button type="submit" variant="primary">
                  {next.label}
                </Button>
              </ActionForm>
            ) : null}

            <Menu
              trigger={
                <Button type="button" variant="ghost" aria-label="More actions">
                  <MoreHorizontal />
                </Button>
              }
            >
              {back ? (
                <ActionMenuItem
                  action={setInvoiceStatusAction}
                  fields={{ invoiceId: invoice.id, status: back.status }}
                >
                  <Undo2 />
                  {back.label}
                </ActionMenuItem>
              ) : null}
              <ActionMenuItem action={duplicateInvoiceAction} fields={{ invoiceId: invoice.id }}>
                <Copy />
                Duplicate as draft
              </ActionMenuItem>
              <ActionMenuItem
                action={archiveInvoiceAction}
                fields={{ invoiceId: invoice.id, archived: archived ? 'false' : 'true' }}
              >
                {archived ? <ArchiveRestore /> : <Archive />}
                {archived ? 'Restore invoice' : 'Archive invoice'}
              </ActionMenuItem>
              {invoice.status === 'draft' || invoice.status === 'sent' ? (
                <>
                  <MenuSeparator />
                  <ActionMenuItem
                    action={setInvoiceStatusAction}
                    fields={{ invoiceId: invoice.id, status: 'void' }}
                    className="text-danger"
                    confirm={{
                      title: `Void ${invoice.number}?`,
                      body: 'This can’t be undone. Its time entries become billable again.',
                      confirmLabel: 'Void invoice',
                    }}
                  >
                    <Ban />
                    Void invoice
                  </ActionMenuItem>
                </>
              ) : null}
              {invoice.status === 'draft' ? (
                <ActionMenuItem
                  action={deleteInvoiceAction}
                  fields={{ invoiceId: invoice.id }}
                  className="text-danger"
                  confirm={{
                    title: `Delete ${invoice.number}?`,
                    body: 'This draft and its line items are removed permanently. Time entries become billable again.',
                    confirmLabel: 'Delete draft',
                    typeToConfirm: invoice.number,
                  }}
                >
                  <Trash2 />
                  Delete draft
                </ActionMenuItem>
              ) : null}
            </Menu>
          </>
        }
      />

      <InvoiceDocument
        invoice={{
          number: invoice.number,
          issueDate: invoice.issueDate,
          dueDate: invoice.dueDate,
          currency: invoice.currency,
          subtotalCents: invoice.subtotalCents,
          taxCents: invoice.taxCents,
          totalCents: invoice.totalCents,
          notes: invoice.notes,
          overdue,
          from: {
            name: org?.name ?? '',
            logoUrl: org?.logoUrl ?? null,
            details: org?.invoiceDetails ?? null,
            footer: org?.invoiceFooter ?? null,
          },
          to: {
            name: invoice.clientName,
            address: client?.address ?? null,
            taxId: client?.taxId ?? null,
            href: `/clients/${invoice.clientId}`,
          },
          items,
        }}
      />
    </AppPage>
  );
}
