import { Clock } from 'lucide-react';
import { getRunningTimer, listTimeEntries, getOrganizationById } from '@radiona/db';
import { formatMoney, timeLineAmountCents } from '@radiona/shared';
import { isOwnerAdmin } from '@/lib/guards';
import { requireProject } from '@/lib/project-access';
import { CreateInvoiceButton } from '@/components/invoices/CreateInvoiceButton';
import { AddEntryButton, EditEntryButton, TimerControl } from '@/components/time/TimeForms';
import {
  AppPage,
  Badge,
  Card,
  DurationText,
  EmptyState,
  FilterSelect,
  PageHeader,
  RelativeDate,
} from '@/components/ui';
import { formatMinutes } from '@/lib/status';

export const dynamic = 'force-dynamic';

/** Group entries by calendar day, newest first. */
function groupByDay<T extends { startedAt: Date }>(entries: T[]): [string, T[]][] {
  const groups = new Map<string, T[]>();
  for (const entry of entries) {
    const day = entry.startedAt.toISOString().slice(0, 10);
    groups.set(day, [...(groups.get(day) ?? []), entry]);
  }
  return [...groups.entries()].sort((a, b) => b[0].localeCompare(a[0]));
}

export default async function TimePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ range?: string }>;
}) {
  const { id } = await params;
  const { range } = await searchParams;
  const { actor, project } = await requireProject(id, 'write');

  const [running, allEntries, org] = await Promise.all([
    getRunningTimer(actor.id),
    listTimeEntries(project.id),
    getOrganizationById(actor.orgId),
  ]);

  // Only this project's own timer counts as running here.
  const runningHere = running?.projectId === project.id;

  // `range=week` trims to the last 7 days; otherwise show everything.
  const weekOnly = range === 'week';
  const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const entries = weekOnly ? allEntries.filter((e) => e.startedAt.getTime() >= cutoff) : allEntries;

  const total = entries.reduce((sum, e) => sum + e.minutes, 0);
  // What the invoice button acts on: every finished entry, whatever range is shown.
  const unbilled = allEntries.filter((e) => e.billable && !e.invoiced && e.endedAt !== null);
  const billable = unbilled.reduce((sum, e) => sum + e.minutes, 0);
  const missingRate = unbilled.filter((e) => !e.rateCents).length;
  const amount = unbilled.reduce(
    (sum, e) => sum + timeLineAmountCents(e.minutes, e.rateCents ?? 0),
    0,
  );
  const days = groupByDay(entries);

  return (
    <AppPage>
      <PageHeader
        meta={
          <>
            <span className="text-ink-muted">{formatMinutes(total)} tracked</span>
            <FilterSelect
              label="Show"
              param="range"
              anyLabel="All time"
              options={[{ value: 'week', label: 'Last 7 days' }]}
            />
            {running && !runningHere ? (
              <span className="text-ink-muted">
                Your timer is running on another project — starting one here stops it.
              </span>
            ) : null}
            {runningHere ? (
              <Badge tone="ok">
                <span className="size-1.5 animate-pulse rounded-full bg-ok" aria-hidden />
                Timer running
              </Badge>
            ) : null}
          </>
        }
        actions={
          <>
            <AddEntryButton projectId={project.id} />
            <TimerControl projectId={project.id} running={runningHere} />
          </>
        }
      />

      {isOwnerAdmin(actor) && unbilled.length > 0 ? (
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="min-w-0">
              <p className="text-ui font-semibold text-ink">
                {formatMinutes(billable)} ready to invoice
              </p>
              <p className="mt-0.5 text-meta text-ink-muted">
                {missingRate > 0
                  ? `${missingRate} ${missingRate === 1 ? 'entry has' : 'entries have'} no hourly rate. Set it before invoicing.`
                  : `Worth ${formatMoney(amount, org?.defaultCurrency)} before tax. Creates a draft you can check first.`}
              </p>
            </div>
            <CreateInvoiceButton projectId={project.id} />
          </div>
        </Card>
      ) : null}

      {days.length === 0 ? (
        <EmptyState
          icon={Clock}
          title={weekOnly ? 'No time in the last 7 days' : 'No time tracked yet'}
          description="Start a timer or log time manually. Billable time can be turned into an invoice."
        />
      ) : (
        <div className="flex flex-col gap-4">
          {days.map(([day, dayEntries]) => {
            const dayTotal = dayEntries.reduce((sum, e) => sum + e.minutes, 0);
            return (
              <section key={day} className="flex flex-col gap-1.5">
                <div className="flex items-baseline justify-between px-1">
                  <h2 className="text-label text-ink-subtle">
                    <RelativeDate date={day} />
                  </h2>
                  <DurationText minutes={dayTotal} className="text-meta text-ink-muted" />
                </div>
                <Card>
                  <ul className="divide-y divide-line">
                    {dayEntries.map((entry) => (
                      <li
                        key={entry.id}
                        className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-4 py-2.5 text-ui"
                      >
                        <span className="min-w-0 flex-1 basis-56">
                          <span className="block truncate text-ink">
                            {entry.description ?? (
                              <span className="text-ink-subtle">No description</span>
                            )}
                          </span>
                          <span className="text-meta text-ink-muted">{entry.userName}</span>
                        </span>

                        <span className="flex shrink-0 items-center gap-3">
                          {entry.invoiced ? (
                            <Badge tone="info">Invoiced</Badge>
                          ) : entry.billable ? (
                            <Badge tone="ok">Billable</Badge>
                          ) : (
                            <Badge tone="neutral">Non-billable</Badge>
                          )}
                          {entry.rateCents ? (
                            <span className="tabular text-meta text-ink-muted">
                              {formatMoney(entry.rateCents, org?.defaultCurrency)}/h
                            </span>
                          ) : entry.billable && !entry.invoiced ? (
                            <span className="text-meta text-warn">No rate</span>
                          ) : null}
                          <span className="tabular w-16 text-right font-medium">
                            {entry.endedAt ? formatMinutes(entry.minutes) : 'running'}
                          </span>
                          {entry.endedAt && !entry.invoiced ? (
                            <EditEntryButton
                              entry={{
                                id: entry.id,
                                description: entry.description,
                                minutes: entry.minutes,
                                billable: entry.billable,
                                rateCents: entry.rateCents,
                              }}
                            />
                          ) : null}
                        </span>
                      </li>
                    ))}
                  </ul>
                </Card>
              </section>
            );
          })}
        </div>
      )}
    </AppPage>
  );
}
