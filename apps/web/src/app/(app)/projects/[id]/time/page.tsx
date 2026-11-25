import { Clock } from 'lucide-react';
import { getRunningTimer, listTimeEntries, getOrganizationById } from '@radiona/db';
import { formatMoney } from '@radiona/shared';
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

  // "This week" trims to the last 7 days; otherwise show everything.
  const weekOnly = range === 'week';
  const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const entries = weekOnly ? allEntries.filter((e) => e.startedAt.getTime() >= cutoff) : allEntries;

  const total = entries.reduce((sum, e) => sum + e.minutes, 0);
  const billable = entries
    .filter((e) => e.billable && !e.invoiced)
    .reduce((sum, e) => sum + e.minutes, 0);
  const days = groupByDay(entries);

  return (
    <AppPage>
      <PageHeader
        meta={
          <>
            <span className="text-ink-muted">{formatMinutes(total)} tracked</span>
            <span className="text-ink-muted">
              {formatMinutes(billable)} billable, not yet invoiced
            </span>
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

      {days.length === 0 ? (
        <EmptyState
          icon={Clock}
          title="No time tracked yet"
          description="Start a timer or log time manually. Billable time can be turned into an invoice."
        />
      ) : (
        <div className="flex flex-col gap-4">
          {days.map(([day, dayEntries]) => {
            const dayTotal = dayEntries.reduce((sum, e) => sum + e.minutes, 0);
            return (
              <section key={day} className="flex flex-col gap-1.5">
                <div className="flex items-baseline justify-between px-1">
                  <h2 className="text-label uppercase text-ink-subtle">
                    <RelativeDate date={day} />
                  </h2>
                  <DurationText minutes={dayTotal} className="text-meta text-ink-muted" />
                </div>
                <Card>
                  <ul className="divide-y divide-line">
                    {dayEntries.map((entry) => (
                      <li
                        key={entry.id}
                        className="flex items-center justify-between gap-3 px-4 py-2.5 text-[0.8125rem]"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-ink">
                            {entry.description ?? (
                              <span className="text-ink-subtle">No description</span>
                            )}
                          </span>
                          <span className="text-xs text-ink-muted">{entry.userName}</span>
                        </span>

                        <span className="flex shrink-0 items-center gap-3">
                          {entry.invoiced ? (
                            <Badge tone="info">Invoiced</Badge>
                          ) : entry.billable ? (
                            <Badge tone="ok">Billable</Badge>
                          ) : (
                            <Badge tone="neutral">Non-billable</Badge>
                          )}
                          <span className="tabular text-xs text-ink-muted">
                            {entry.rateCents
                              ? formatMoney(entry.rateCents, org?.defaultCurrency)
                              : '—'}
                          </span>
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

      {isOwnerAdmin(actor) ? (
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div>
              <p className="text-[0.8125rem] font-semibold text-ink">Billing</p>
              <p className="text-xs text-ink-muted">
                Turns {formatMinutes(billable)} of billable time into a draft invoice.
              </p>
            </div>
            <CreateInvoiceButton projectId={project.id} />
          </div>
        </Card>
      ) : null}
    </AppPage>
  );
}
