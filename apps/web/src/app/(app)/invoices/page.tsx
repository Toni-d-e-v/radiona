import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Archive, Receipt } from 'lucide-react';
import {
  getOrganizationById,
  listClientsForActor,
  listInvoiceClients,
  listInvoices,
  listProjectRates,
  listUnbilledEntries,
} from '@radiona/db';
import { canAccess, formatMoney } from '@radiona/shared';
import { requireStaff } from '@/lib/guards';
import { NewInvoiceButton } from '@/components/invoices/NewInvoiceButton';
import { InvoiceTable } from '@/components/invoices/InvoiceTable';
import { InvoiceStatusTabs, type InvoiceTab } from '@/components/invoices/InvoiceStatusTabs';
import {
  AppPage,
  Badge,
  Button,
  Card,
  EmptyState,
  FilterBar,
  FilterSelect,
  Metric,
  PageHeader,
  Section,
} from '@/components/ui';
import { groupByProject, toBillable } from '@/lib/billable';
import { formatMinutes, isInvoiceOverdue } from '@/lib/status';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Invoices' };

type Invoices = Awaited<ReturnType<typeof listInvoices>>;

/** One total per currency: adding different currencies together means nothing. */
function totals(invoices: Invoices, fallback: string): string {
  const sums = new Map<string, number>();
  for (const { currency, totalCents } of invoices) {
    sums.set(currency, (sums.get(currency) ?? 0) + totalCents);
  }
  if (sums.size === 0) return formatMoney(0, fallback);
  return [...sums].map(([code, cents]) => formatMoney(cents, code)).join(' + ');
}

const plural = (count: number): string => `${count} ${count === 1 ? 'invoice' : 'invoices'}`;

export default async function InvoicesPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; client?: string; archived?: string }>;
}) {
  const actor = await requireStaff();
  if (!canAccess(actor, { type: 'billing', orgId: actor.orgId }, 'read')) redirect('/dashboard');
  const sp = await searchParams;
  const archived = sp.archived === '1';

  const [scoped, live, clientOptions, org, clients, unbilledEntries, projectRates] =
    await Promise.all([
      listInvoices(actor.orgId, { clientId: sp.client || undefined, archived }),
      // The summary describes the business, so it ignores the filters below it.
      listInvoices(actor.orgId),
      listInvoiceClients(actor.orgId),
      getOrganizationById(actor.orgId),
      listClientsForActor(actor),
      listUnbilledEntries(actor.orgId),
      listProjectRates(actor.orgId),
    ]);

  const currency = org?.defaultCurrency ?? 'USD';
  const isOverdue = (i: Invoices[number]): boolean => isInvoiceOverdue(i.status, i.dueDate);

  const sent = live.filter((i) => i.status === 'sent');
  const overdue = live.filter(isOverdue);
  const drafts = live.filter((i) => i.status === 'draft');
  const year = String(new Date().getUTCFullYear());
  const paid = live.filter((i) => i.status === 'paid' && i.issueDate.startsWith(year));

  const groups: Record<string, { label: string; match: (i: Invoices[number]) => boolean }> = {
    draft: { label: 'Draft', match: (i) => i.status === 'draft' },
    sent: { label: 'Awaiting payment', match: (i) => i.status === 'sent' },
    overdue: { label: 'Overdue', match: isOverdue },
    paid: { label: 'Paid', match: (i) => i.status === 'paid' },
    void: { label: 'Void', match: (i) => i.status === 'void' },
  };
  const group = sp.status ? groups[sp.status] : undefined;
  const shown = group ? scoped.filter(group.match) : scoped;
  const tabs: InvoiceTab[] = [
    { value: null, label: 'All', count: scoped.length },
    ...Object.entries(groups).map(([value, { label, match }]) => ({
      value,
      label,
      count: scoped.filter(match).length,
    })),
  ];
  const unbilled = groupByProject(unbilledEntries);
  const dialog = {
    clients: clients.map((client) => ({ id: client.id, name: client.name })),
    currency,
    entries: toBillable(unbilledEntries),
    projectRates,
    taxPercent: String(Number(org?.invoiceTaxPercent ?? 0)),
    dueDays: org?.invoiceDueDays ?? 14,
  };
  const newInvoice = clients.length > 0 ? <NewInvoiceButton {...dialog} /> : null;

  return (
    <AppPage>
      <PageHeader
        title={archived ? 'Archived invoices' : 'Invoices'}
        actions={
          <>
            <Button asChild variant="ghost">
              <Link href={archived ? '/invoices' : '/invoices?archived=1'}>
                <Archive />
                {archived ? 'Back to active' : 'Archived'}
              </Link>
            </Button>
            {archived ? null : newInvoice}
          </>
        }
      />

      {!archived && live.length > 0 ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Metric
            href="/invoices?status=sent"
            label="Awaiting payment"
            value={totals(sent, currency)}
            detail={plural(sent.length)}
          />
          <Metric
            href="/invoices?status=overdue"
            label="Overdue"
            tone={overdue.length > 0 ? 'alert' : 'default'}
            value={totals(overdue, currency)}
            detail={overdue.length > 0 ? plural(overdue.length) : 'Nothing late'}
          />
          <Metric
            href="/invoices?status=draft"
            label="Drafts"
            value={totals(drafts, currency)}
            detail={drafts.length > 0 ? `${plural(drafts.length)} to send` : 'Nothing to send'}
          />
          <Metric
            href="/invoices?status=paid"
            label={`Paid, issued in ${year}`}
            value={totals(paid, currency)}
            detail={plural(paid.length)}
          />
        </div>
      ) : null}

      {!archived && unbilled.length > 0 ? (
        <Section title="Ready to invoice">
          <Card>
            <ul className="divide-y divide-line">
              {unbilled.slice(0, 5).map((row) => (
                <li key={row.projectId}>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2.5 text-ui">
                    <span className="min-w-0 flex-1 basis-40">
                      <Link
                        href={`/projects/${row.projectId}/time`}
                        className="block truncate font-medium text-ink hover:underline"
                      >
                        {row.projectName}
                      </Link>
                      <span className="block truncate text-meta text-ink-muted">
                        {row.clientName}
                      </span>
                    </span>
                    {row.missingRate > 0 ? (
                      <Badge tone="warn">{row.missingRate} without a rate</Badge>
                    ) : null}
                    <span className="shrink-0 text-right tabular">
                      <span className="block font-medium text-ink">
                        {formatMoney(row.amountCents, currency)}
                      </span>
                      <span className="block text-meta text-ink-muted">
                        {formatMinutes(row.minutes)}
                      </span>
                    </span>
                    <NewInvoiceButton
                      {...dialog}
                      clientId={row.clientId}
                      projectId={row.projectId}
                      label="Invoice"
                      ariaLabel={`Invoice ${row.projectName}`}
                      variant="secondary"
                      size="sm"
                    />
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        </Section>
      ) : null}

      {scoped.length === 0 && !sp.client ? (
        <EmptyState
          icon={Receipt}
          title={archived ? 'Nothing archived' : 'No invoices yet'}
          description={
            archived
              ? 'Invoices you archive are kept here.'
              : clients.length === 0
                ? 'Add a client first, then you can invoice them.'
                : 'Write one from scratch, or track billable time on a project and invoice it from the Time tab.'
          }
          action={
            archived ? null : clients.length === 0 ? (
              <Button asChild variant="primary">
                <Link href="/clients">Go to clients</Link>
              </Button>
            ) : null
          }
        />
      ) : (
        <div className="flex min-w-0 flex-col gap-3">
          <InvoiceStatusTabs tabs={tabs} />
          <FilterBar params={['client']} resultCount={scoped.length}>
            <FilterSelect
              label="Client"
              param="client"
              options={clientOptions.map((c) => ({ value: c.id, label: c.name }))}
            />
          </FilterBar>
          <InvoiceTable
            invoices={shown.map((i) => ({
              id: i.id,
              number: i.number,
              clientName: i.clientName,
              status: i.status,
              currency: i.currency,
              totalCents: i.totalCents,
              issueDate: i.issueDate,
              dueDate: i.dueDate,
            }))}
          />
        </div>
      )}
    </AppPage>
  );
}
