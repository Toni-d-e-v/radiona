import { redirect } from 'next/navigation';
import { Clock } from 'lucide-react';
import { timeReport } from '@radiona/db';
import { requireStaff, isOwnerAdmin } from '@/lib/guards';
import {
  EmptyState,
  PageHeader,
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

export default async function TimeReportPage() {
  const actor = await requireStaff();
  if (!isOwnerAdmin(actor)) redirect('/dashboard');

  const rows = await timeReport(actor.orgId);
  const total = rows.reduce((sum, r) => sum + r.totalMinutes, 0);
  const billable = rows.reduce((sum, r) => sum + r.billableMinutes, 0);

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <PageHeader
        title="Time report"
        meta={
          rows.length > 0 ? (
            <span className="text-ink-muted">
              {formatMinutes(total)} tracked · {formatMinutes(billable)} billable
            </span>
          ) : null
        }
      />

      {rows.length === 0 ? (
        <EmptyState
          icon={Clock}
          title="No time tracked yet"
          description="Time logged on any project rolls up here."
        />
      ) : (
        <TableFrame>
          <Table>
            <THead>
              <TR>
                <TH>Project</TH>
                <TH>Client</TH>
                <TH className="text-right">Tracked</TH>
                <TH className="text-right">Billable</TH>
              </TR>
            </THead>
            <TBody>
              {rows.map((row) => (
                <TR key={row.projectId}>
                  <TD className="font-medium">{row.projectName}</TD>
                  <TD className="text-ink-muted">{row.clientName}</TD>
                  <TD className="text-right tabular">{formatMinutes(row.totalMinutes)}</TD>
                  <TD className="text-right tabular">{formatMinutes(row.billableMinutes)}</TD>
                </TR>
              ))}
            </TBody>
          </Table>
        </TableFrame>
      )}
    </div>
  );
}
