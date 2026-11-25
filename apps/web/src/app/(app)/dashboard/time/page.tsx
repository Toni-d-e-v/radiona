import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Clock } from 'lucide-react';
import { timeReport, type TimeReportGroup } from '@radiona/db';
import { canAccess } from '@radiona/shared';
import { requireStaff } from '@/lib/guards';
import {
  AppPage,
  Button,
  EmptyState,
  Field,
  Input,
  PageHeader,
  Select,
  Table,
  TableFrame,
  TBody,
  TD,
  TH,
  THead,
  TR,
} from '@/components/ui';
import { cn } from '@/lib/cn';
import { formatMinutes } from '@/lib/status';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Time report' };

const GROUPS: { value: TimeReportGroup; label: string }[] = [
  { value: 'project', label: 'Project' },
  { value: 'user', label: 'Person' },
  { value: 'client', label: 'Client' },
];

const share = (part: number, whole: number): string =>
  whole === 0 ? '—' : `${Math.round((part / whole) * 100)}%`;

const DAY_MS = 86_400_000;

/** A yyyy-mm-dd param as UTC midnight; anything malformed is ignored. */
function parseDay(value: string | undefined): Date | undefined {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

export default async function TimeReportPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string; by?: string }>;
}) {
  const actor = await requireStaff();
  if (!canAccess(actor, { type: 'billing', orgId: actor.orgId }, 'read')) redirect('/dashboard');

  const sp = await searchParams;
  const from = parseDay(sp.from);
  const to = parseDay(sp.to);
  const groupBy = GROUPS.find((group) => group.value === sp.by)?.value ?? 'project';

  const rows = await timeReport(actor.orgId, {
    from,
    // `to` is inclusive of the chosen day.
    to: to ? new Date(to.getTime() + DAY_MS) : undefined,
    groupBy,
  });
  const total = rows.reduce((sum, r) => sum + r.totalMinutes, 0);
  const billable = rows.reduce((sum, r) => sum + r.billableMinutes, 0);

  const today = new Date();
  const monthStart = (offset: number): Date =>
    new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + offset, 1));
  const day = (date: Date): string => date.toISOString().slice(0, 10);
  const presets = [
    { label: 'All time', from: '', to: '' },
    { label: 'Last 7 days', from: day(new Date(today.getTime() - 6 * DAY_MS)), to: day(today) },
    { label: 'This month', from: day(monthStart(0)), to: day(today) },
    {
      label: 'Last month',
      from: day(monthStart(-1)),
      to: day(new Date(monthStart(0).getTime() - DAY_MS)),
    },
    { label: 'This year', from: `${today.getUTCFullYear()}-01-01`, to: day(today) },
  ];
  const fromText = from ? (sp.from ?? '') : '';
  const toText = to ? (sp.to ?? '') : '';

  return (
    <AppPage className="max-w-[60rem]">
      <PageHeader title="Time report" />

      <div className="flex flex-col gap-3">
        <nav aria-label="Date range" className="flex flex-wrap gap-1.5">
          {presets.map((preset) => {
            const active = preset.from === fromText && preset.to === toText;
            const query = new URLSearchParams({ by: groupBy });
            if (preset.from) query.set('from', preset.from);
            if (preset.to) query.set('to', preset.to);
            return (
              <Link
                key={preset.label}
                href={`/dashboard/time?${query.toString()}`}
                aria-current={active ? 'true' : undefined}
                className={cn(
                  'flex h-8 items-center rounded border px-2.5 text-ui transition-colors',
                  active
                    ? 'border-accent/40 bg-accent-weak font-medium text-ink'
                    : 'border-line-strong bg-surface text-ink-muted hover:text-ink',
                )}
              >
                {preset.label}
              </Link>
            );
          })}
        </nav>
        {/* Keyed so a preset updates the fields, which are otherwise left as typed. */}
        <form key={`${fromText}|${toText}|${groupBy}`} className="flex flex-wrap items-end gap-2">
          <Field label="From">
            <Input name="from" type="date" defaultValue={fromText} />
          </Field>
          <Field label="To">
            <Input name="to" type="date" defaultValue={toText} />
          </Field>
          <Field label="Group by">
            <Select name="by" defaultValue={groupBy}>
              {GROUPS.map((group) => (
                <option key={group.value} value={group.value}>
                  {group.label}
                </option>
              ))}
            </Select>
          </Field>
          <Button type="submit">Update report</Button>
        </form>
      </div>

      {rows.length === 0 ? (
        <EmptyState
          icon={Clock}
          title="No time in this range"
          description="Try a wider range. Time logged on any project shows up here."
        />
      ) : (
        <TableFrame>
          <Table>
            <THead>
              <TR>
                <TH>{GROUPS.find((group) => group.value === groupBy)?.label}</TH>
                {groupBy === 'project' ? <TH className="hidden sm:table-cell">Client</TH> : null}
                <TH className="text-right">Tracked</TH>
                <TH className="text-right">Billable</TH>
                <TH className="hidden text-right sm:table-cell">Billable share</TH>
              </TR>
            </THead>
            <TBody>
              {rows.map((row) => (
                <TR key={row.id}>
                  <TD className="font-medium">
                    {groupBy === 'user' ? (
                      row.label
                    ) : (
                      <Link
                        href={
                          groupBy === 'project' ? `/projects/${row.id}/time` : `/clients/${row.id}`
                        }
                        className="hover:underline"
                      >
                        {row.label}
                      </Link>
                    )}
                  </TD>
                  {groupBy === 'project' ? (
                    <TD className="hidden text-ink-muted sm:table-cell">{row.detail}</TD>
                  ) : null}
                  <TD className="whitespace-nowrap text-right tabular">
                    {formatMinutes(row.totalMinutes)}
                  </TD>
                  <TD className="whitespace-nowrap text-right tabular">
                    {formatMinutes(row.billableMinutes)}
                  </TD>
                  <TD className="hidden text-right tabular text-ink-muted sm:table-cell">
                    {share(row.billableMinutes, row.totalMinutes)}
                  </TD>
                </TR>
              ))}
            </TBody>
            <tfoot>
              <tr className="border-t border-line-strong font-semibold">
                <TD>Total</TD>
                {groupBy === 'project' ? <TD className="hidden sm:table-cell" /> : null}
                <TD className="whitespace-nowrap text-right tabular">{formatMinutes(total)}</TD>
                <TD className="whitespace-nowrap text-right tabular">{formatMinutes(billable)}</TD>
                <TD className="hidden text-right tabular sm:table-cell">
                  {share(billable, total)}
                </TD>
              </tr>
            </tfoot>
          </Table>
        </TableFrame>
      )}
    </AppPage>
  );
}
