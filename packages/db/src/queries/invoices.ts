import { and, desc, eq, inArray, isNotNull, isNull, sql } from 'drizzle-orm';
import {
  computeTotals,
  formatInvoiceNumber,
  timeLineAmountCents,
  lineAmountCents,
} from '@radiona/shared';
import { db } from '../client';
import { clients, invoiceLineItems, invoices, timeEntries } from '../schema';

export type InvoiceRow = typeof invoices.$inferSelect;
export type InvoiceStatus = InvoiceRow['status'];
export type InvoiceLineItemRow = typeof invoiceLineItems.$inferSelect;

export interface InvoiceFilters {
  status?: InvoiceStatus;
  clientId?: string;
  archived?: boolean;
}

export async function listInvoices(
  orgId: string,
  filters: InvoiceFilters = {},
): Promise<(InvoiceRow & { clientName: string })[]> {
  const conditions = [eq(invoices.orgId, orgId)];
  conditions.push(filters.archived ? isNotNull(invoices.archivedAt) : isNull(invoices.archivedAt));
  if (filters.status) conditions.push(eq(invoices.status, filters.status));
  if (filters.clientId) conditions.push(eq(invoices.clientId, filters.clientId));

  return db
    .select({
      id: invoices.id,
      orgId: invoices.orgId,
      clientId: invoices.clientId,
      projectId: invoices.projectId,
      number: invoices.number,
      status: invoices.status,
      currency: invoices.currency,
      issueDate: invoices.issueDate,
      dueDate: invoices.dueDate,
      subtotalCents: invoices.subtotalCents,
      taxCents: invoices.taxCents,
      totalCents: invoices.totalCents,
      notes: invoices.notes,
      createdAt: invoices.createdAt,
      updatedAt: invoices.updatedAt,
      archivedAt: invoices.archivedAt,
      clientName: clients.name,
    })
    .from(invoices)
    .innerJoin(clients, eq(clients.id, invoices.clientId))
    .where(and(...conditions))
    .orderBy(desc(invoices.createdAt));
}

export async function getInvoiceWithItems(
  id: string,
): Promise<
  { invoice: InvoiceRow & { clientName: string }; items: InvoiceLineItemRow[] } | undefined
> {
  const [invoice] = await db
    .select({
      id: invoices.id,
      orgId: invoices.orgId,
      clientId: invoices.clientId,
      projectId: invoices.projectId,
      number: invoices.number,
      status: invoices.status,
      currency: invoices.currency,
      issueDate: invoices.issueDate,
      dueDate: invoices.dueDate,
      subtotalCents: invoices.subtotalCents,
      taxCents: invoices.taxCents,
      totalCents: invoices.totalCents,
      notes: invoices.notes,
      createdAt: invoices.createdAt,
      updatedAt: invoices.updatedAt,
      archivedAt: invoices.archivedAt,
      clientName: clients.name,
    })
    .from(invoices)
    .innerJoin(clients, eq(clients.id, invoices.clientId))
    .where(eq(invoices.id, id))
    .limit(1);
  if (!invoice) return undefined;
  const items = await db.select().from(invoiceLineItems).where(eq(invoiceLineItems.invoiceId, id));
  return { invoice, items };
}

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

async function nextInvoiceNumber(orgId: string, tx: Tx): Promise<string> {
  const [row] = await tx
    .select({ count: sql<number>`count(*)::int` })
    .from(invoices)
    .where(eq(invoices.orgId, orgId));
  return formatInvoiceNumber((row?.count ?? 0) + 1);
}

export interface CreateInvoiceFromEntriesInput {
  orgId: string;
  clientId: string;
  projectId?: string | null;
  entryIds: string[];
  taxRatePercent: number;
  currency: string;
  issueDate: string;
  dueDate: string;
  notes?: string;
}

/** Build an invoice from billable, uninvoiced time entries (one line per entry). */
export async function createInvoiceFromEntries(
  input: CreateInvoiceFromEntriesInput,
): Promise<{ id: string } | { error: string }> {
  return db.transaction(async (tx) => {
    const entries = await tx
      .select()
      .from(timeEntries)
      .where(
        and(
          inArray(timeEntries.id, input.entryIds),
          eq(timeEntries.billable, true),
          eq(timeEntries.invoiced, false),
        ),
      );
    if (entries.length === 0) return { error: 'No billable, uninvoiced entries selected.' };

    const lines = entries.map((e) => {
      const amount = timeLineAmountCents(e.minutes, e.rateCents ?? 0);
      const hours = (e.minutes / 60).toFixed(2);
      return {
        description: e.description ?? 'Time',
        quantity: hours,
        unitAmountCents: e.rateCents ?? 0,
        amountCents: amount,
        sourceTimeEntryIds: [e.id],
      };
    });

    const totals = computeTotals(
      lines.map((l) => l.amountCents),
      input.taxRatePercent,
    );
    const number = await nextInvoiceNumber(input.orgId, tx);

    const [invoice] = await tx
      .insert(invoices)
      .values({
        orgId: input.orgId,
        clientId: input.clientId,
        projectId: input.projectId ?? null,
        number,
        currency: input.currency,
        issueDate: input.issueDate,
        dueDate: input.dueDate,
        subtotalCents: totals.subtotalCents,
        taxCents: totals.taxCents,
        totalCents: totals.totalCents,
        notes: input.notes ?? null,
      })
      .returning({ id: invoices.id });
    if (!invoice) throw new Error('failed to create invoice');

    await tx.insert(invoiceLineItems).values(
      lines.map((l) => ({
        invoiceId: invoice.id,
        description: l.description,
        quantity: l.quantity,
        unitAmountCents: l.unitAmountCents,
        amountCents: l.amountCents,
        sourceTimeEntryIds: l.sourceTimeEntryIds,
      })),
    );

    await tx
      .update(timeEntries)
      .set({ invoiced: true, updatedAt: new Date() })
      .where(
        inArray(
          timeEntries.id,
          entries.map((e) => e.id),
        ),
      );

    return { id: invoice.id };
  });
}

export interface ManualLine {
  description: string;
  quantity: number;
  unitAmountCents: number;
}

export async function createManualInvoice(input: {
  orgId: string;
  clientId: string;
  projectId?: string | null;
  lines: ManualLine[];
  taxRatePercent: number;
  currency: string;
  issueDate: string;
  dueDate: string;
  notes?: string;
}): Promise<{ id: string }> {
  return db.transaction(async (tx) => {
    const computed = input.lines.map((l) => ({
      ...l,
      amountCents: lineAmountCents(l.quantity, l.unitAmountCents),
    }));
    const totals = computeTotals(
      computed.map((l) => l.amountCents),
      input.taxRatePercent,
    );
    const number = await nextInvoiceNumber(input.orgId, tx);

    const [invoice] = await tx
      .insert(invoices)
      .values({
        orgId: input.orgId,
        clientId: input.clientId,
        projectId: input.projectId ?? null,
        number,
        currency: input.currency,
        issueDate: input.issueDate,
        dueDate: input.dueDate,
        subtotalCents: totals.subtotalCents,
        taxCents: totals.taxCents,
        totalCents: totals.totalCents,
        notes: input.notes ?? null,
      })
      .returning({ id: invoices.id });
    if (!invoice) throw new Error('failed to create invoice');

    await tx.insert(invoiceLineItems).values(
      computed.map((l) => ({
        invoiceId: invoice.id,
        description: l.description,
        quantity: String(l.quantity),
        unitAmountCents: l.unitAmountCents,
        amountCents: l.amountCents,
      })),
    );
    return { id: invoice.id };
  });
}

export async function updateInvoiceStatus(id: string, status: InvoiceStatus): Promise<void> {
  await db.update(invoices).set({ status, updatedAt: new Date() }).where(eq(invoices.id, id));
}

/** Owning org id for an invoice (access checks). */
export async function getInvoiceOrg(id: string): Promise<{ orgId: string } | undefined> {
  const [row] = await db
    .select({ orgId: invoices.orgId })
    .from(invoices)
    .where(eq(invoices.id, id))
    .limit(1);
  return row;
}

export async function setInvoiceArchived(id: string, archived: boolean): Promise<void> {
  await db
    .update(invoices)
    .set({ archivedAt: archived ? new Date() : null, updatedAt: new Date() })
    .where(eq(invoices.id, id));
}

/** Hard delete. Only offered for drafts — sent/paid invoices are records. */
export async function deleteInvoice(id: string): Promise<void> {
  await db.delete(invoices).where(eq(invoices.id, id));
}

/** Copy an invoice and its lines into a fresh draft with the next number. */
export async function duplicateInvoice(id: string): Promise<{ id: string } | null> {
  return db.transaction(async (tx) => {
    const source = await tx.query.invoices.findFirst({ where: eq(invoices.id, id) });
    if (!source) return null;

    const number = await nextInvoiceNumber(source.orgId, tx);
    const [copy] = await tx
      .insert(invoices)
      .values({
        orgId: source.orgId,
        clientId: source.clientId,
        projectId: source.projectId,
        number,
        status: 'draft',
        currency: source.currency,
        issueDate: source.issueDate,
        dueDate: source.dueDate,
        subtotalCents: source.subtotalCents,
        taxCents: source.taxCents,
        totalCents: source.totalCents,
        notes: source.notes,
      })
      .returning({ id: invoices.id });
    if (!copy) throw new Error('failed to duplicate invoice');

    const items = await tx
      .select()
      .from(invoiceLineItems)
      .where(eq(invoiceLineItems.invoiceId, id));

    if (items.length > 0) {
      await tx.insert(invoiceLineItems).values(
        items.map((item) => ({
          invoiceId: copy.id,
          description: item.description,
          quantity: item.quantity,
          unitAmountCents: item.unitAmountCents,
          amountCents: item.amountCents,
          // The copy is not tied to the original's time entries.
          sourceTimeEntryIds: null,
        })),
      );
    }

    return { id: copy.id };
  });
}

/** Distinct clients that have invoices, for the filter control. */
export async function listInvoiceClients(orgId: string): Promise<{ id: string; name: string }[]> {
  const rows = await db
    .selectDistinct({ id: clients.id, name: clients.name })
    .from(invoices)
    .innerJoin(clients, eq(clients.id, invoices.clientId))
    .where(eq(invoices.orgId, orgId))
    .orderBy(clients.name);
  return rows;
}
