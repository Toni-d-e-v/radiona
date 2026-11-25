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
import { formatMinutes } from '@/lib/status';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Time report' };

const GROUPS: { value: TimeReportGroup; label: string }[] = [
  { value: 'project', label: 'Project' },
  { value: 'user', label: 'Person' },
  { value: 'client', label: 'Client' },
];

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

  return (
    <AppPage width="prose">
      <PageHeader
        title="Time report"
        meta={
          <span className="text-ink-muted">
            {formatMinutes(total)} tracked · {formatMinutes(billable)} billable
          </span>
        }
      />

      <form className="flex flex-wrap items-end gap-2">
        <Field label="From">
          <Input name="from" type="date" defaultValue={from ? sp.from : ''} />
        </Field>
        <Field label="To">
          <Input name="to" type="date" defaultValue={to ? sp.to : ''} />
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
        <Button type="submit" variant="primary">
          Apply
        </Button>
      </form>

      {rows.length === 0 ? (
        <EmptyState
          icon={Clock}
          title="No time in this range"
          description="Time logged on any project rolls up here."
        />
      ) : (
        <TableFrame>
          <Table>
            <THead>
              <TR>
                <TH>{GROUPS.find((group) => group.value === groupBy)?.label}</TH>
                {groupBy === 'project' ? <TH>Client</TH> : null}
                <TH className="text-right">Tracked</TH>
                <TH className="text-right">Billable</TH>
              </TR>
            </THead>
            <TBody>
              {rows.map((row) => (
                <TR key={row.id}>
                  <TD className="font-medium">{row.label}</TD>
                  {groupBy === 'project' ? <TD className="text-ink-muted">{row.detail}</TD> : null}
                  <TD className="text-right tabular">{formatMinutes(row.totalMinutes)}</TD>
                  <TD className="text-right tabular">{formatMinutes(row.billableMinutes)}</TD>
                </TR>
              ))}
            </TBody>
          </Table>
        </TableFrame>
      )}
    </AppPage>
  );
}
