'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import {
  createInvoice,
  deleteInvoice,
  duplicateInvoice,
  getClientById,
  getInvoiceOrg,
  getInvoiceWithItems,
  listOrgAdmins,
  recordActivity,
  setInvoiceArchived,
  updateDraftInvoice,
  updateInvoiceStatus,
} from '@radiona/db';
import {
  canAccess,
  formatMoney,
  createInvoiceSchema,
  updateInvoiceSchema,
  type Actor,
} from '@radiona/shared';
import { notifyUser } from '@/lib/notify';
import { getActor } from '@/lib/session';
import type { ActionState } from '@/lib/action-state';

/** Tell the other owners and admins when money moves. */
async function announceStatus(actor: Actor, invoiceId: string, status: string): Promise<void> {
  await recordActivity({
    orgId: actor.orgId,
    actorId: actor.id,
    action: `marked ${status}`,
    entityType: 'invoice',
    entityId: invoiceId,
  });
  if (status !== 'sent' && status !== 'paid') return;
  const data = await getInvoiceWithItems(invoiceId);
  if (!data) return;
  for (const admin of await listOrgAdmins(actor.orgId)) {
    if (admin.id === actor.id) continue;
    await notifyUser(admin.id, {
      type: 'invoice',
      title: `Invoice ${data.invoice.number} was marked as ${status}`,
      body: `${data.invoice.clientName} · ${formatMoney(data.invoice.totalCents, data.invoice.currency)}`,
      staffLink: `/invoices/${invoiceId}`,
    });
  }
}

const STATUS_MESSAGE: Record<string, string> = {
  draft: 'Invoice moved back to draft.',
  sent: 'Invoice marked as sent.',
  paid: 'Invoice marked as paid.',
  void: 'Invoice voided.',
};

export async function setInvoiceStatusAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await getActor();
  if (!actor) return { error: 'You’re signed out. Sign in and try again.' };
  if (!canAccess(actor, { type: 'billing', orgId: actor.orgId }, 'write')) {
    return { error: 'Only owners and admins can change an invoice’s status.' };
  }

  const id = String(formData.get('invoiceId'));
  const statusRaw = String(formData.get('status'));
  const status = (['draft', 'sent', 'paid', 'void'] as const).find((s) => s === statusRaw);
  if (!status) return { error: 'That status isn’t valid.' };

  const org = await getInvoiceOrg(id);
  if (!org || org.orgId !== actor.orgId) return { error: 'Invoice not found.' };

  if (!(await updateInvoiceStatus(id, status))) {
    return { error: `This invoice can’t be moved to ${status} from its current status.` };
  }
  await announceStatus(actor, id, status);
  revalidatePath(`/invoices/${id}`);
  revalidatePath('/invoices');
  return { ok: true, message: STATUS_MESSAGE[status] ?? 'Invoice updated.' };
}

export async function archiveInvoiceAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await getActor();
  if (!actor) return { error: 'You’re signed out. Sign in and try again.' };
  if (!canAccess(actor, { type: 'billing', orgId: actor.orgId }, 'write')) {
    return { error: 'Only owners and admins can archive invoices.' };
  }

  const id = String(formData.get('invoiceId'));
  const archive = formData.get('archived') !== 'false';
  const org = await getInvoiceOrg(id);
  if (!org || org.orgId !== actor.orgId) return { error: 'Invoice not found.' };

  await setInvoiceArchived(id, archive);
  revalidatePath('/invoices');
  revalidatePath(`/invoices/${id}`);
  return { ok: true, message: archive ? 'Invoice archived.' : 'Invoice restored.' };
}

export async function duplicateInvoiceAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await getActor();
  if (!actor) return { error: 'You’re signed out. Sign in and try again.' };
  if (!canAccess(actor, { type: 'billing', orgId: actor.orgId }, 'write')) {
    return { error: 'Only owners and admins can duplicate invoices.' };
  }

  const id = String(formData.get('invoiceId'));
  const org = await getInvoiceOrg(id);
  if (!org || org.orgId !== actor.orgId) return { error: 'Invoice not found.' };

  const copy = await duplicateInvoice(id);
  if (!copy) return { error: 'Invoice not found.' };
  revalidatePath('/invoices');
  redirect(`/invoices/${copy.id}`);
}

export async function deleteInvoiceAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await getActor();
  if (!actor) return { error: 'You’re signed out. Sign in and try again.' };
  if (!canAccess(actor, { type: 'billing', orgId: actor.orgId }, 'delete')) {
    return { error: 'Only owners and admins can delete invoices.' };
  }

  const id = String(formData.get('invoiceId'));
  const data = await getInvoiceWithItems(id);
  if (!data || data.invoice.orgId !== actor.orgId) return { error: 'Invoice not found.' };
  if (data.invoice.status !== 'draft') {
    return { error: 'Only drafts can be deleted. Void or archive this one instead.' };
  }

  await deleteInvoice(id);
  revalidatePath('/invoices');
  redirect('/invoices');
}

/** Apply a status change to several invoices at once. */
export async function bulkInvoiceStatusAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await getActor();
  if (!actor) return { error: 'You’re signed out. Sign in and try again.' };
  if (!canAccess(actor, { type: 'billing', orgId: actor.orgId }, 'write')) {
    return { error: 'Only owners and admins can change invoices.' };
  }

  const ids = formData.getAll('invoiceIds').map(String).filter(Boolean);
  if (ids.length === 0) return { error: 'Select at least one invoice first.' };

  const statusRaw = String(formData.get('status'));
  const status = (['draft', 'sent', 'paid', 'void'] as const).find((s) => s === statusRaw);
  if (!status) return { error: 'That status isn’t valid.' };

  let changed = 0;
  let skipped = 0;
  for (const id of new Set(ids)) {
    const org = await getInvoiceOrg(id);
    if (!org || org.orgId !== actor.orgId) continue;
    if (await updateInvoiceStatus(id, status)) {
      changed += 1;
      await announceStatus(actor, id, status);
    } else {
      skipped += 1;
    }
  }

  revalidatePath('/invoices');
  const skippedText =
    skipped > 0 ? ` ${skipped} skipped — not allowed from their current status.` : '';
  if (changed === 0) return { error: `Nothing updated.${skippedText}` };
  return {
    ok: true,
    message: `Updated ${changed} ${changed === 1 ? 'invoice' : 'invoices'}.${skippedText}`,
  };
}

/** A draft from tracked time, typed-in lines, or both. */
export async function createInvoiceAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await getActor();
  if (!actor) return { error: 'You’re signed out. Sign in and try again.' };
  if (!canAccess(actor, { type: 'billing', orgId: actor.orgId }, 'write')) {
    return { error: 'Only owners and admins can create invoices.' };
  }

  const descriptions = formData.getAll('lineDescription').map(String);
  const quantities = formData.getAll('lineQuantity').map(String);
  const units = formData.getAll('lineUnit').map(String);
  const parsed = createInvoiceSchema.safeParse({
    clientId: formData.get('clientId'),
    currency: formData.get('currency'),
    issueDate: formData.get('issueDate'),
    dueDate: formData.get('dueDate'),
    tax: formData.get('tax') || '0',
    notes: formData.get('notes') ?? '',
    lines: descriptions.map((description, index) => ({
      description,
      quantity: quantities[index] ?? '',
      unit: units[index] ?? '',
    })),
    entryIds: formData.getAll('entryIds').map(String),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Invalid input' };

  const client = await getClientById(parsed.data.clientId);
  if (!client || client.orgId !== actor.orgId) return { error: 'Client not found.' };

  const invoice = await createInvoice({
    orgId: actor.orgId,
    clientId: client.id,
    entryIds: parsed.data.entryIds,
    lines: parsed.data.lines.map((line) => ({
      description: line.description,
      quantity: line.quantity,
      unitAmountCents: line.unit,
    })),
    taxRatePercent: parsed.data.tax,
    currency: parsed.data.currency,
    issueDate: parsed.data.issueDate,
    dueDate: parsed.data.dueDate,
    notes: parsed.data.notes || undefined,
  });
  if ('error' in invoice) return { error: invoice.error };
  revalidatePath('/invoices');
  redirect(`/invoices/${invoice.id}`);
}

/** Rewrite a draft's dates, tax, notes and lines. */
export async function updateInvoiceAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const actor = await getActor();
  if (!actor) return { error: 'You’re signed out. Sign in and try again.' };

  const ids = formData.getAll('lineId').map(String);
  const descriptions = formData.getAll('lineDescription').map(String);
  const quantities = formData.getAll('lineQuantity').map(String);
  const units = formData.getAll('lineUnit').map(String);
  const parsed = updateInvoiceSchema.safeParse({
    invoiceId: formData.get('invoiceId'),
    currency: formData.get('currency'),
    issueDate: formData.get('issueDate'),
    dueDate: formData.get('dueDate'),
    tax: formData.get('tax') || '0',
    notes: formData.get('notes') ?? '',
    lines: descriptions.map((description, index) => ({
      id: ids[index] || undefined,
      description,
      quantity: quantities[index] ?? '',
      unit: units[index] ?? '',
    })),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Invalid input' };
  if (!canAccess(actor, { type: 'billing', orgId: actor.orgId }, 'write')) {
    return { error: 'Only owners and admins can edit invoices.' };
  }

  const { invoiceId, lines, ...head } = parsed.data;
  const result = await updateDraftInvoice({
    id: invoiceId,
    orgId: actor.orgId,
    currency: head.currency,
    issueDate: head.issueDate,
    dueDate: head.dueDate,
    taxRatePercent: head.tax,
    notes: head.notes,
    lines: lines.map((line) => ({
      id: line.id,
      description: line.description,
      quantity: line.quantity,
      unitAmountCents: line.unit,
    })),
  });
  if ('error' in result) return { error: result.error };
  await recordActivity({
    orgId: actor.orgId,
    actorId: actor.id,
    action: 'edited',
    entityType: 'invoice',
    entityId: invoiceId,
  });
  revalidatePath(`/invoices/${invoiceId}`);
  revalidatePath('/invoices');
  return { ok: true, message: 'Draft saved.' };
}
