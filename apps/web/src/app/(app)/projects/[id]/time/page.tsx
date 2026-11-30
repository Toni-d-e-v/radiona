import { Clock } from 'lucide-react';
import {
  getDefaultRate,
  getOrganizationById,
  getRunningTimer,
  listTimeEntries,
  listUnbilledEntries,
} from '@radiona/db';
import { canAccess, formatMoney } from '@radiona/shared';
import { groupByProject, toBillable } from '@/lib/billable';
import { requireProject } from '@/lib/project-access';
import { NewInvoiceButton } from '@/components/invoices/NewInvoiceButton';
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
  const { actor, project, client, canWrite, canSeeTime } = await requireProject(id);
  const canBill = canAccess(actor, { type: 'billing', orgId: actor.orgId }, 'write');

  const [running, allEntries, org, defaultRate, unbilled] = await Promise.all([
    getRunningTimer(actor.id),
    // Without the grant, a member sees only their own hours.
    listTimeEntries(project.id, canSeeTime ? undefined : actor.id),
    getOrganizationById(actor.orgId),
    getDefaultRate(project.id),
    canBill ? listUnbilledEntries(actor.orgId, project.id) : [],
  ]);

  // Only this project's own timer counts as running here.
  const runningHere = running?.projectId === project.id;

  // `range=week` trims to the last 7 days; otherwise show everything.
  const weekOnly = range === 'week';
  const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const entries = weekOnly ? allEntries.filter((e) => e.startedAt.getTime() >= cutoff) : allEntries;

  const total = entries.reduce((sum, e) => sum + e.minutes, 0);
  // Everything unbilled, whatever range is shown below.
  const [ready] = groupByProject(unbilled);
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
          canWrite ? (
            <>
              <AddEntryButton projectId={project.id} defaultRateCents={defaultRate} />
              <TimerControl
                projectId={project.id}
                running={runningHere}
                defaultRateCents={defaultRate}
              />
            </>
          ) : null
        }
      />

      {ready ? (
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="min-w-0">
              <p className="text-ui font-semibold text-ink">
                {formatMinutes(ready.minutes)} ready to invoice
              </p>
              <p className="mt-0.5 text-meta text-ink-muted">
                {ready.missingRate > 0
                  ? `${ready.missingRate} ${ready.missingRate === 1 ? 'entry has' : 'entries have'} no hourly rate. Set a default rate in Settings.`
                  : `Worth ${formatMoney(ready.amountCents, org?.defaultCurrency)} before tax.`}
              </p>
            </div>
            <NewInvoiceButton
              clients={[{ id: client.id, name: client.name }]}
              currency={org?.defaultCurrency ?? 'USD'}
              entries={toBillable(unbilled)}
              projectRates={[
                { id: project.id, clientId: client.id, name: project.name, rateCents: defaultRate },
              ]}
              clientId={client.id}
              projectId={project.id}
              label="Invoice billable time"
              taxPercent={String(Number(org?.invoiceTaxPercent ?? 0))}
              dueDays={org?.invoiceDueDays ?? 14}
            />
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
                          {(entry.rateCents ?? (entry.invoiced ? null : defaultRate)) ? (
                            <span className="tabular text-meta text-ink-muted">
                              {formatMoney(
                                entry.rateCents ?? defaultRate ?? 0,
                                org?.defaultCurrency,
                              )}
                              /h
                            </span>
                          ) : entry.billable && !entry.invoiced ? (
                            <span className="text-meta text-warn">No rate</span>
                          ) : null}
                          <span className="tabular w-16 text-right font-medium">
                            {entry.endedAt ? formatMinutes(entry.minutes) : 'running'}
                          </span>
                          {entry.endedAt && !entry.invoiced ? (
                            <EditEntryButton
                              defaultRateCents={defaultRate}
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
