import { timeLineAmountCents } from '@radiona/shared';
import type { UnbilledEntry } from '@radiona/db';
import type { BillableEntry } from '@/components/invoices/NewInvoiceButton';

/** Query rows → what the invoice dialog may know about an entry. */
export function toBillable(rows: UnbilledEntry[]): BillableEntry[] {
  return rows.map((row) => ({
    id: row.id,
    clientId: row.clientId,
    projectId: row.projectId,
    projectName: row.projectName,
    description: row.description,
    userName: row.userName,
    minutes: row.minutes,
    day: row.startedAt.toISOString().slice(0, 10),
    rateCents: row.rateCents,
  }));
}

export interface UnbilledProject {
  clientId: string;
  clientName: string;
  projectId: string;
  projectName: string;
  minutes: number;
  amountCents: number;
  missingRate: number;
}

/** Totals per project, most time first. */
export function groupByProject(rows: UnbilledEntry[]): UnbilledProject[] {
  const groups = new Map<string, UnbilledProject>();
  for (const row of rows) {
    const group = groups.get(row.projectId) ?? {
      clientId: row.clientId,
      clientName: row.clientName,
      projectId: row.projectId,
      projectName: row.projectName,
      minutes: 0,
      amountCents: 0,
      missingRate: 0,
    };
    group.minutes += row.minutes;
    group.amountCents += timeLineAmountCents(row.minutes, row.rateCents ?? 0);
    if (!row.rateCents) group.missingRate += 1;
    groups.set(row.projectId, group);
  }
  return [...groups.values()].sort((a, b) => b.minutes - a.minutes);
}
