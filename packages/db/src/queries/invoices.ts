import { and, asc, desc, eq, inArray, isNotNull, isNull, sql } from 'drizzle-orm';
import {
  computeTotals,
  canTransitionInvoice,
  formatInvoiceNumber,
  isUuid,
  nextInvoiceSequence,
  timeLineAmountCents,
  lineAmountCents,
} from '@radiona/shared';
import { db } from '../client';
import {
  clients,
  invoiceLineItems,
  invoices,
  organizations,
  projects,
  timeEntries,
} from '../schema';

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
  if (filters.clientId && !isUuid(filters.clientId)) return [];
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
      taxPercent: invoices.taxPercent,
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
  if (!isUuid(id)) return undefined;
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
      taxPercent: invoices.taxPercent,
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
  const items = await db
    .select()
    .from(invoiceLineItems)
    .where(eq(invoiceLineItems.invoiceId, id))
    .orderBy(asc(invoiceLineItems.position), asc(invoiceLineItems.amountCents));
  return { invoice, items };
}

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

async function nextInvoiceNumber(orgId: string, tx: Tx): Promise<string> {
  // The row lock serializes numbering, so two invoices created at once can't collide.
  await tx
    .select({ id: organizations.id })
    .from(organizations)
    .where(eq(organizations.id, orgId))
    .for('update');
  const rows = await tx
    .select({ number: invoices.number })
    .from(invoices)
    .where(eq(invoices.orgId, orgId));
  return formatInvoiceNumber(nextInvoiceSequence(rows.map((row) => row.number)));
}

export interface InvoiceLine {
  description: string;
  quantity: number;
  unitAmountCents: number;
}

export interface CreateInvoiceInput {
  orgId: string;
  clientId: string;
  /** Tracked time to bill. Every entry must belong to the client. */
  entryIds: string[];
  /** Typed-in lines, added after the time. */
  lines: InvoiceLine[];
  taxRatePercent: number;
  currency: string;
  issueDate: string;
  dueDate: string;
  notes?: string;
}

type DraftLine = InvoiceLine & { amountCents: number; sourceTimeEntryIds: string[] | null };

/** Build a draft from tracked time, typed lines, or both. */
export async function createInvoice(
  input: CreateInvoiceInput,
): Promise<{ id: string } | { error: string }> {
  return db.transaction(async (tx) => {
    const entries =
      input.entryIds.length === 0
        ? []
        : await tx
            .select({
              id: timeEntries.id,
              description: timeEntries.description,
              minutes: timeEntries.minutes,
              projectId: projects.id,
              projectName: projects.name,
              rateCents: sql<
                number | null
              >`coalesce(${timeEntries.rateCents}, ${projects.rateCents}, ${organizations.defaultRateCents})`,
            })
            .from(timeEntries)
            .innerJoin(projects, eq(projects.id, timeEntries.projectId))
            .innerJoin(clients, eq(clients.id, projects.clientId))
            .innerJoin(organizations, eq(organizations.id, clients.orgId))
            .where(
              and(
                inArray(timeEntries.id, input.entryIds),
                eq(clients.id, input.clientId),
                eq(clients.orgId, input.orgId),
                eq(timeEntries.billable, true),
                eq(timeEntries.invoiced, false),
                isNotNull(timeEntries.endedAt),
              ),
            )
            .orderBy(asc(timeEntries.startedAt))
            // Locked so a concurrent invoice can't bill the same hours.
            .for('update', { of: timeEntries });
    if (entries.length !== new Set(input.entryIds).size) {
      return {
        error: 'Some of that time has just changed or been invoiced. Reload and try again.',
      };
    }
    const unrated = entries.filter((e) => !e.rateCents).length;
    if (unrated > 0) {
      return {
        error: `${unrated} billable ${unrated === 1 ? 'entry has' : 'entries have'} no hourly rate. Set a default rate in Settings, or a rate on the entry.`,
      };
    }

    const projectIds = new Set(entries.map((e) => e.projectId));
    const lines: DraftLine[] = [
      ...entries.map((e) => {
        const rate = e.rateCents ?? 0;
        const work = e.description || 'Time';
        return {
          // With several projects on one invoice, each line says which it was.
          description: projectIds.size > 1 ? `${e.projectName}: ${work}` : work,
          quantity: Number((e.minutes / 60).toFixed(2)),
          unitAmountCents: rate,
          amountCents: timeLineAmountCents(e.minutes, rate),
          sourceTimeEntryIds: [e.id],
        };
      }),
      ...input.lines.map((l) => ({
        ...l,
        amountCents: lineAmountCents(l.quantity, l.unitAmountCents),
        sourceTimeEntryIds: null,
      })),
    ];
    if (lines.length === 0) return { error: 'Add some tracked time or a line first.' };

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
        projectId: projectIds.size === 1 ? [...projectIds][0] : null,
        number,
        currency: input.currency,
        issueDate: input.issueDate,
        dueDate: input.dueDate,
        subtotalCents: totals.subtotalCents,
        taxCents: totals.taxCents,
        taxPercent: input.taxRatePercent.toFixed(2),
        totalCents: totals.totalCents,
        notes: input.notes ?? null,
      })
      .returning({ id: invoices.id });
    if (!invoice) throw new Error('failed to create invoice');

    await tx.insert(invoiceLineItems).values(
      lines.map((l, position) => ({
        invoiceId: invoice.id,
        position,
        description: l.description,
        quantity: String(l.quantity),
        unitAmountCents: l.unitAmountCents,
        amountCents: l.amountCents,
        sourceTimeEntryIds: l.sourceTimeEntryIds,
      })),
    );
    if (entries.length > 0) {
      await tx
        .update(timeEntries)
        .set({ invoiced: true, updatedAt: new Date() })
        .where(
          inArray(
            timeEntries.id,
            entries.map((e) => e.id),
          ),
        );
    }
    return { id: invoice.id };
  });
}

export interface DraftLineInput {
  /** An existing line of this invoice to keep; absent for a new line. */
  id?: string;
  description: string;
  quantity: number;
  unitAmountCents: number;
}

export interface UpdateDraftInput {
  id: string;
  orgId: string;
  currency: string;
  issueDate: string;
  dueDate: string;
  taxRatePercent: number;
  notes?: string;
  lines: DraftLineInput[];
}

/**
 * Rewrite a draft's header and lines. Lines left out are removed, and any
 * tracked time they billed returns to the unbilled pool. Kept lines stay tied
 * to their time entries even when edited.
 */
export async function updateDraftInvoice(
  input: UpdateDraftInput,
): Promise<{ ok: true } | { error: string }> {
  return db.transaction(async (tx) => {
    const [invoice] = await tx
      .select({ status: invoices.status })
      .from(invoices)
      .where(and(eq(invoices.id, input.id), eq(invoices.orgId, input.orgId)))
      .for('update');
    if (!invoice) return { error: 'Invoice not found.' };
    if (invoice.status !== 'draft') {
      return { error: 'Only drafts can be edited. Move it back to draft first.' };
    }

    const existing = await tx
      .select({ id: invoiceLineItems.id, ids: invoiceLineItems.sourceTimeEntryIds })
      .from(invoiceLineItems)
      .where(eq(invoiceLineItems.invoiceId, input.id));
    const known = new Set(existing.map((line) => line.id));
    if (input.lines.some((line) => line.id !== undefined && !known.has(line.id))) {
      return { error: 'This invoice has just changed. Reload and try again.' };
    }
    if (input.lines.length === 0) return { error: 'An invoice needs at least one line.' };

    const kept = new Set(input.lines.map((line) => line.id).filter(Boolean));
    const removed = existing.filter((line) => !kept.has(line.id));
    const released = removed
      .flatMap((line): unknown[] => (Array.isArray(line.ids) ? line.ids : []))
      .filter((id): id is string => typeof id === 'string');
    if (released.length > 0) {
      await tx
        .update(timeEntries)
        .set({ invoiced: false, updatedAt: new Date() })
        .where(inArray(timeEntries.id, released));
    }
    if (removed.length > 0) {
      await tx.delete(invoiceLineItems).where(
        inArray(
          invoiceLineItems.id,
          removed.map((line) => line.id),
        ),
      );
    }

    const amounts: number[] = [];
    for (const [position, line] of input.lines.entries()) {
      const amountCents = lineAmountCents(line.quantity, line.unitAmountCents);
      amounts.push(amountCents);
      const values = {
        position,
        description: line.description,
        quantity: String(line.quantity),
        unitAmountCents: line.unitAmountCents,
        amountCents,
      };
      if (line.id) {
        await tx.update(invoiceLineItems).set(values).where(eq(invoiceLineItems.id, line.id));
      } else {
        await tx
          .insert(invoiceLineItems)
          .values({ ...values, invoiceId: input.id, sourceTimeEntryIds: null });
      }
    }

    const totals = computeTotals(amounts, input.taxRatePercent);
    await tx
      .update(invoices)
      .set({
        currency: input.currency,
        issueDate: input.issueDate,
        dueDate: input.dueDate,
        subtotalCents: totals.subtotalCents,
        taxCents: totals.taxCents,
        taxPercent: input.taxRatePercent.toFixed(2),
        totalCents: totals.totalCents,
        notes: input.notes || null,
        updatedAt: new Date(),
      })
      .where(eq(invoices.id, input.id));
    return { ok: true };
  });
}

/** Return an invoice's time entries to the unbilled pool. */
async function releaseEntries(tx: Tx, invoiceId: string): Promise<void> {
  const items = await tx
    .select({ ids: invoiceLineItems.sourceTimeEntryIds })
    .from(invoiceLineItems)
    .where(eq(invoiceLineItems.invoiceId, invoiceId));
  const ids = items
    .flatMap((item): unknown[] => (Array.isArray(item.ids) ? item.ids : []))
    .filter((id): id is string => typeof id === 'string');
  if (ids.length === 0) return;
  await tx
    .update(timeEntries)
    .set({ invoiced: false, updatedAt: new Date() })
    .where(inArray(timeEntries.id, ids));
}

/** Apply a legal status change; voiding releases the billed time. False if not allowed. */
export async function updateInvoiceStatus(id: string, status: InvoiceStatus): Promise<boolean> {
  return db.transaction(async (tx) => {
    const [invoice] = await tx
      .select({ status: invoices.status })
      .from(invoices)
      .where(eq(invoices.id, id))
      .for('update');
    if (!invoice || !canTransitionInvoice(invoice.status, status)) return false;
    if (status === 'void') await releaseEntries(tx, id);
    await tx.update(invoices).set({ status, updatedAt: new Date() }).where(eq(invoices.id, id));
    return true;
  });
}

/** Owning org id for an invoice (access checks). */
export async function getInvoiceOrg(id: string): Promise<{ orgId: string } | undefined> {
  if (!isUuid(id)) return undefined;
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
  await db.transaction(async (tx) => {
    await releaseEntries(tx, id);
    await tx.delete(invoices).where(eq(invoices.id, id));
  });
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
        // Same payment term, counted from today.
        issueDate: new Date().toISOString().slice(0, 10),
        dueDate: new Date(Date.now() + (Date.parse(source.dueDate) - Date.parse(source.issueDate)))
          .toISOString()
          .slice(0, 10),
        subtotalCents: source.subtotalCents,
        taxCents: source.taxCents,
        taxPercent: source.taxPercent,
        totalCents: source.totalCents,
        notes: source.notes,
      })
      .returning({ id: invoices.id });
    if (!copy) throw new Error('failed to duplicate invoice');

    const items = await tx
      .select()
      .from(invoiceLineItems)
      .where(eq(invoiceLineItems.invoiceId, id))
      .orderBy(asc(invoiceLineItems.position));

    if (items.length > 0) {
      await tx.insert(invoiceLineItems).values(
        items.map((item, position) => ({
          invoiceId: copy.id,
          position,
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
