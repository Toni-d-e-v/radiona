import { notFound, redirect } from 'next/navigation';
import Link from 'next/link';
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
import { getInvoiceWithItems, getOrganizationById } from '@radiona/db';
import { canAccess, formatMoney } from '@radiona/shared';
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
  Card,
  Menu,
  MenuSeparator,
  PageHeader,
  Table,
  TBody,
  TD,
  TH,
  THead,
  TR,
} from '@/components/ui';
import { SetCrumbs } from '@/components/shell/chrome';
import { formatDay, invoiceDisplayStatus, isInvoiceOverdue } from '@/lib/status';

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

/** "10.00" → "10", "1.50" → "1.5". */
const quantity = (value: string): string => String(Number(value));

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
  const money = (cents: number): string => formatMoney(cents, invoice.currency);
  const next = NEXT_STEP[invoice.status];
  const back = STEP_BACK[invoice.status];
  const display = invoiceDisplayStatus(invoice.status, invoice.dueDate);
  const overdue = isInvoiceOverdue(invoice.status, invoice.dueDate);
  const archived = invoice.archivedAt !== null;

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

      {/* Laid out like the document the client receives. */}
      <Card className="overflow-hidden">
        <dl className="grid grid-cols-2 gap-x-6 gap-y-4 border-b border-line p-5 sm:grid-cols-4">
          <Fact label="From">{org?.name}</Fact>
          <Fact label="Bill to">
            <Link href={`/clients/${invoice.clientId}`} className="hover:underline">
              {invoice.clientName}
            </Link>
          </Fact>
          <Fact label="Issued">{formatDay(invoice.issueDate)}</Fact>
          <Fact label="Due">
            <span className={overdue ? 'text-danger' : undefined}>
              {formatDay(invoice.dueDate)}
            </span>
          </Fact>
        </dl>

        <div className="hidden overflow-x-auto sm:block">
          <Table>
            <THead>
              <TR>
                <TH className="pl-5">Description</TH>
                <TH className="text-right">Qty</TH>
                <TH className="text-right">Price</TH>
                <TH className="pr-5 text-right">Amount</TH>
              </TR>
            </THead>
            <TBody>
              {items.map((item) => (
                <TR key={item.id}>
                  <TD className="pl-5 [overflow-wrap:anywhere]">{item.description}</TD>
                  <TD className="text-right tabular text-ink-muted">{quantity(item.quantity)}</TD>
                  <TD className="whitespace-nowrap text-right tabular text-ink-muted">
                    {money(item.unitAmountCents)}
                  </TD>
                  <TD className="whitespace-nowrap pr-5 text-right tabular font-medium">
                    {money(item.amountCents)}
                  </TD>
                </TR>
              ))}
            </TBody>
          </Table>
        </div>
        <ul className="divide-y divide-line sm:hidden">
          {items.map((item) => (
            <li key={item.id} className="flex items-start justify-between gap-4 px-5 py-3 text-ui">
              <span className="min-w-0 [overflow-wrap:anywhere]">
                {item.description}
                <span className="block text-meta text-ink-muted">
                  {quantity(item.quantity)} × {money(item.unitAmountCents)}
                </span>
              </span>
              <span className="shrink-0 tabular font-medium">{money(item.amountCents)}</span>
            </li>
          ))}
        </ul>

        <dl className="ml-auto flex w-full max-w-xs flex-col gap-2 border-t border-line px-5 py-4 text-ui sm:border-t-0">
          <div className="flex justify-between gap-4">
            <dt className="text-ink-muted">Subtotal</dt>
            <dd className="tabular">{money(invoice.subtotalCents)}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-ink-muted">Tax</dt>
            <dd className="tabular">{money(invoice.taxCents)}</dd>
          </div>
          <div className="mt-1 flex items-baseline justify-between gap-4 border-t border-line pt-3">
            <dt className="font-semibold">Total</dt>
            <dd className="text-h2 tabular">{money(invoice.totalCents)}</dd>
          </div>
        </dl>

        {invoice.notes ? (
          <div className="border-t border-line p-5">
            <p className="text-meta text-ink-muted">Notes</p>
            <p className="mt-1 whitespace-pre-line text-ui text-ink">{invoice.notes}</p>
          </div>
        ) : null}
      </Card>
    </AppPage>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-meta text-ink-muted">{label}</dt>
      <dd className="mt-0.5 text-ui font-medium text-ink [overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
}
