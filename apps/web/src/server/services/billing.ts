import 'server-only';
import { getInvoiceWithItems, listInvoices, projectTimeReport } from '@radiona/db';
import { canAccess, canSeeProjectTime, type Actor } from '@radiona/shared';
import { ApiError } from '@/lib/api-auth';
import { projectFor } from './access';

/** Invoices and time for MCP. The same rules as the invoice and time screens. */

const DAY = /^\d{4}-\d{2}-\d{2}$/;

function requireBilling(actor: Actor): void {
  if (!canAccess(actor, { type: 'billing', orgId: actor.orgId }, 'read')) {
    throw new ApiError(403, 'Only owners and admins see invoices');
  }
}

export async function listInvoicesFor(actor: Actor, status?: string) {
  requireBilling(actor);
  const valid = ['draft', 'sent', 'paid', 'void'] as const;
  const filter = valid.find((s) => s === status);
  return (await listInvoices(actor.orgId, filter ? { status: filter } : {})).map((invoice) => ({
    id: invoice.id,
    number: invoice.number,
    status: invoice.status,
    clientName: invoice.clientName,
    issueDate: invoice.issueDate,
    dueDate: invoice.dueDate,
    currency: invoice.currency,
    totalCents: invoice.totalCents,
  }));
}

export async function readInvoice(actor: Actor, invoiceId: string) {
  requireBilling(actor);
  const found = await getInvoiceWithItems(invoiceId);
  if (!found || found.invoice.orgId !== actor.orgId) throw new ApiError(404, 'Invoice not found');
  const { invoice, items } = found;
  return {
    id: invoice.id,
    number: invoice.number,
    status: invoice.status,
    clientName: invoice.clientName,
    issueDate: invoice.issueDate,
    dueDate: invoice.dueDate,
    currency: invoice.currency,
    subtotalCents: invoice.subtotalCents,
    taxCents: invoice.taxCents,
    totalCents: invoice.totalCents,
    notes: invoice.notes,
    items: items.map((item) => ({
      description: item.description,
      quantity: Number(item.quantity),
      unitAmountCents: item.unitAmountCents,
      amountCents: item.amountCents,
    })),
  };
}

export async function projectTime(
  actor: Actor,
  projectId: string,
  args: { from?: string; to?: string; groupBy?: string; billableOnly?: boolean },
) {
  const { orgId, membership, grants } = await projectFor(actor, projectId);
  if (!canSeeProjectTime(actor, { orgId, membership, grants })) {
    throw new ApiError(403, 'You don’t see everyone’s time on this project');
  }
  if ((args.from && !DAY.test(args.from)) || (args.to && !DAY.test(args.to))) {
    throw new ApiError(400, 'Dates are yyyy-mm-dd');
  }
  const groupBy = args.groupBy === 'user' ? 'user' : 'task';
  const rows = await projectTimeReport(projectId, {
    from: args.from ? new Date(`${args.from}T00:00:00Z`) : undefined,
    to: args.to ? new Date(new Date(`${args.to}T00:00:00Z`).getTime() + 86_400_000) : undefined,
    groupBy,
    billableOnly: args.billableOnly === true,
  });
  return {
    groupBy,
    rows: rows.map(({ label, totalMinutes, billableMinutes }) => ({
      label,
      totalMinutes,
      billableMinutes,
    })),
    totalMinutes: rows.reduce((sum, row) => sum + row.totalMinutes, 0),
    billableMinutes: rows.reduce((sum, row) => sum + row.billableMinutes, 0),
  };
}
