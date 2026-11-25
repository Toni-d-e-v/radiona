import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Receipt } from 'lucide-react';
import {
  getOrganizationById,
  listClientsForActor,
  listInvoiceClients,
  listInvoices,
  type InvoiceStatus,
} from '@radiona/db';
import { formatMoney } from '@radiona/shared';
import { requireStaff, isOwnerAdmin } from '@/lib/guards';
import { NewInvoiceButton } from '@/components/invoices/NewInvoiceButton';
import { InvoiceTable } from '@/components/invoices/InvoiceTable';
import { AppPage, Button, EmptyState, PageHeader, Select } from '@/components/ui';
import { isInvoiceOverdue } from '@/lib/status';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Invoices' };

const STATUSES: InvoiceStatus[] = ['draft', 'sent', 'paid', 'void'];

export default async function InvoicesPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; client?: string; archived?: string }>;
}) {
  const actor = await requireStaff();
  if (!isOwnerAdmin(actor)) redirect('/dashboard');
  const sp = await searchParams;

  const status = STATUSES.find((s) => s === sp.status);
  const archived = sp.archived === '1';

  const [invoices, clientOptions, org, clients] = await Promise.all([
    listInvoices(actor.orgId, { status, clientId: sp.client || undefined, archived }),
    listInvoiceClients(actor.orgId),
    getOrganizationById(actor.orgId),
    listClientsForActor(actor),
  ]);

  // Never add different currencies together.
  const outstanding = new Map<string, number>();
  for (const invoice of invoices) {
    if (invoice.status !== 'sent') continue;
    outstanding.set(
      invoice.currency,
      (outstanding.get(invoice.currency) ?? 0) + invoice.totalCents,
    );
  }
  const currency = org?.defaultCurrency ?? 'USD';
  const outstandingText =
    outstanding.size === 0
      ? formatMoney(0, currency)
      : [...outstanding].map(([code, cents]) => formatMoney(cents, code)).join(' + ');
  const overdue = invoices.filter((i) => isInvoiceOverdue(i.status, i.dueDate)).length;
  const filtered = Boolean(status || sp.client || archived);

  return (
    <AppPage>
      <PageHeader
        title={archived ? 'Archived invoices' : 'Invoices'}
        meta={
          <>
            <span className="text-ink-muted">{outstandingText} awaiting payment</span>
            {overdue > 0 ? <span className="text-danger">{overdue} overdue</span> : null}
          </>
        }
        actions={
          <>
            <Button asChild variant="secondary" size="md">
              <Link href={archived ? '/invoices' : '/invoices?archived=1'}>
                {archived ? 'Active invoices' : 'View archived'}
              </Link>
            </Button>
            {!archived && clients.length > 0 ? (
              <NewInvoiceButton
                clients={clients.map((client) => ({ id: client.id, name: client.name }))}
                currency={currency}
              />
            ) : null}
          </>
        }
      />

      <form className="flex flex-wrap items-end gap-2 rounded-lg border border-line bg-surface px-3 py-2.5">
        {archived ? <input type="hidden" name="archived" value="1" /> : null}
        <label className="flex flex-col gap-1">
          <span className="text-[0.625rem] font-semibold uppercase tracking-[0.08em] text-ink-subtle">
            Status
          </span>
          <Select name="status" defaultValue={sp.status ?? ''} className="w-36">
            <option value="">Any</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </Select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-[0.625rem] font-semibold uppercase tracking-[0.08em] text-ink-subtle">
            Client
          </span>
          <Select name="client" defaultValue={sp.client ?? ''} className="w-44">
            <option value="">Any</option>
            {clientOptions.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </label>
        <Button type="submit" variant="primary">
          Apply
        </Button>
        {filtered ? (
          <Button asChild variant="ghost">
            <Link href="/invoices">Clear</Link>
          </Button>
        ) : null}
      </form>

      {invoices.length === 0 ? (
        <EmptyState
          icon={Receipt}
          title={filtered ? 'Nothing matches those filters' : 'No invoices yet'}
          description={
            filtered
              ? 'Try widening or clearing the filters.'
              : 'Track billable time on a project, then generate an invoice from its Time tab.'
          }
        />
      ) : (
        <InvoiceTable
          invoices={invoices.map((i) => ({
            id: i.id,
            number: i.number,
            clientName: i.clientName,
            status: i.status,
            currency: i.currency,
            totalCents: i.totalCents,
            dueDate: i.dueDate,
            archived: i.archivedAt !== null,
          }))}
        />
      )}
    </AppPage>
  );
}
