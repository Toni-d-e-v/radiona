import { notFound, redirect } from 'next/navigation';
import { Archive, ArchiveRestore, Copy, Download, MoreHorizontal, Trash2 } from 'lucide-react';
import { getInvoiceWithItems } from '@radiona/db';
import { formatMoney } from '@radiona/shared';
import { requireStaff, isOwnerAdmin } from '@/lib/guards';
import {
  archiveInvoiceAction,
  deleteInvoiceAction,
  duplicateInvoiceAction,
  setInvoiceStatusAction,
} from '@/server/invoice-actions';
import { ActionForm } from '@/components/ui/ActionForm';
import {
  AppPage,
  Badge,
  Button,
  Card,
  Menu,
  MenuItem,
  MenuSeparator,
  Mono,
  PageHeader,
  Table,
  TableFrame,
  TBody,
  TD,
  TH,
  THead,
  TR,
} from '@/components/ui';
import { invoiceDisplayStatus } from '@/lib/status';

export const dynamic = 'force-dynamic';

const NEXT_STATUS: Record<string, { label: string; status: string; danger?: boolean }[]> = {
  draft: [
    { label: 'Mark as sent', status: 'sent' },
    { label: 'Void', status: 'void', danger: true },
  ],
  sent: [
    { label: 'Mark as paid', status: 'paid' },
    { label: 'Back to draft', status: 'draft' },
    { label: 'Void', status: 'void', danger: true },
  ],
  paid: [{ label: 'Back to sent', status: 'sent' }],
  void: [{ label: 'Back to draft', status: 'draft' }],
};

export default async function InvoiceDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requireStaff();
  if (!isOwnerAdmin(actor)) redirect('/dashboard');
  const { id } = await params;

  const data = await getInvoiceWithItems(id);
  if (!data || data.invoice.orgId !== actor.orgId) notFound();
  const { invoice, items } = data;
  const money = (cents: number) => formatMoney(cents, invoice.currency);
  const actions = NEXT_STATUS[invoice.status] ?? [];
  const display = invoiceDisplayStatus(invoice.status, invoice.dueDate);
  const archived = invoice.archivedAt !== null;

  return (
    <AppPage width="prose">
      <PageHeader
        crumbs={[{ label: 'Invoices', href: '/invoices' }]}
        title={invoice.number}
        meta={
          <>
            <Badge tone={display.tone}>{display.label}</Badge>
            {archived ? <Badge tone="neutral">Archived</Badge> : null}
            <span className="text-ink-muted">{invoice.clientName}</span>
            <span className="tabular text-ink-muted">
              Issued {invoice.issueDate} · due {invoice.dueDate}
            </span>
          </>
        }
        actions={
          <>
            {actions.map((action) => (
              <ActionForm key={action.status} action={setInvoiceStatusAction}>
                <input type="hidden" name="invoiceId" value={invoice.id} />
                <input type="hidden" name="status" value={action.status} />
                <Button type="submit" variant={action.danger ? 'danger' : 'primary'} size="md">
                  {action.label}
                </Button>
              </ActionForm>
            ))}

            <Button asChild>
              <a href={`/invoices/${invoice.id}/pdf`} target="_blank" rel="noreferrer">
                <Download />
                PDF
              </a>
            </Button>

            <Menu
              trigger={
                <Button type="button" variant="ghost" size="md" aria-label="More actions">
                  <MoreHorizontal />
                </Button>
              }
            >
              <MenuItem
                render={
                  <ActionForm action={duplicateInvoiceAction}>
                    <input type="hidden" name="invoiceId" value={invoice.id} />
                    <button type="submit" className="flex w-full items-center gap-2 text-left">
                      <Copy />
                      Duplicate as draft
                    </button>
                  </ActionForm>
                }
              />
              <MenuItem
                render={
                  <ActionForm action={archiveInvoiceAction}>
                    <input type="hidden" name="invoiceId" value={invoice.id} />
                    <input type="hidden" name="archived" value={archived ? 'false' : 'true'} />
                    <button type="submit" className="flex w-full items-center gap-2 text-left">
                      {archived ? <ArchiveRestore /> : <Archive />}
                      {archived ? 'Restore invoice' : 'Archive invoice'}
                    </button>
                  </ActionForm>
                }
              />
              {invoice.status === 'draft' ? (
                <>
                  <MenuSeparator />
                  <MenuItem
                    render={
                      <ActionForm
                        action={deleteInvoiceAction}
                        confirm={{
                          title: `Delete ${invoice.number}?`,
                          body: 'This draft and its line items are removed permanently. Time entries stay billable.',
                          confirmLabel: 'Delete draft',
                          typeToConfirm: invoice.number,
                        }}
                      >
                        <input type="hidden" name="invoiceId" value={invoice.id} />
                        <button
                          type="submit"
                          className="flex w-full items-center gap-2 text-left text-danger"
                        >
                          <Trash2 />
                          Delete draft
                        </button>
                      </ActionForm>
                    }
                  />
                </>
              ) : null}
            </Menu>
          </>
        }
      />

      <TableFrame>
        <Table>
          <THead>
            <TR>
              <TH>Description</TH>
              <TH className="text-right">Qty</TH>
              <TH className="text-right">Unit</TH>
              <TH className="text-right">Amount</TH>
            </TR>
          </THead>
          <TBody>
            {items.map((item) => (
              <TR key={item.id}>
                <TD>{item.description}</TD>
                <TD className="text-right tabular text-ink-muted">{item.quantity}</TD>
                <TD className="text-right tabular text-ink-muted">{money(item.unitAmountCents)}</TD>
                <TD className="text-right tabular font-medium">{money(item.amountCents)}</TD>
              </TR>
            ))}
          </TBody>
        </Table>
      </TableFrame>

      <Card className="ml-auto w-full max-w-xs">
        <dl className="flex flex-col gap-2 p-4 text-[0.8125rem]">
          <div className="flex justify-between">
            <dt className="text-ink-muted">Subtotal</dt>
            <dd className="tabular">{money(invoice.subtotalCents)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-ink-muted">Tax</dt>
            <dd className="tabular">{money(invoice.taxCents)}</dd>
          </div>
          <div className="mt-1 flex justify-between border-t border-line pt-2">
            <dt className="font-semibold">Total</dt>
            <dd>
              <Mono className="text-base font-semibold">{money(invoice.totalCents)}</Mono>
            </dd>
          </div>
        </dl>
      </Card>

      {invoice.notes ? <p className="text-ui text-ink-muted">{invoice.notes}</p> : null}
    </AppPage>
  );
}
