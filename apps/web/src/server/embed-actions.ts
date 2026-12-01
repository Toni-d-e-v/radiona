'use server';

import { canUserAccessPage, getPageAuthContext, getProjectById, listInvoices } from '@radiona/db';
import { canAccess, isUuid } from '@radiona/shared';
import { embedPlaceholderHtml, invoiceEmbedHtml, timeReportHtml } from '@/lib/embed-html';
import { loadInvoiceEmbed, loadTimeReport, type TimeReportProps } from '@/lib/embeds';
import { rateLimit } from '@/lib/rate-limit';
import { getActor } from '@/lib/session';

/**
 * Live data for invoice and time report blocks in the editor. Same loaders and
 * rules as rendered pages (lib/embeds.ts), so the editor never shows its author
 * more than the page would.
 */

async function pageFor(pageId: string) {
  const actor = await getActor();
  if (!actor || !isUuid(pageId)) return null;
  if (!rateLimit(`embeds:${actor.id}`, 240, 60_000).ok) return null;
  const ctx = await getPageAuthContext(pageId);
  if (!ctx || ctx.orgId !== actor.orgId) return null;
  if (!(await canUserAccessPage(actor.id, pageId, 'read'))) return null;
  return {
    actor,
    page: { orgId: ctx.orgId, projectId: ctx.projectId, visibility: ctx.visibility },
  };
}

const UNAVAILABLE = 'You can’t see this here.';

export async function invoiceEmbedHtmlAction(pageId: string, invoiceId: string): Promise<string> {
  const found = await pageFor(pageId);
  if (!found) return embedPlaceholderHtml('invoice', UNAVAILABLE);
  const data = await loadInvoiceEmbed(found.actor, found.page, invoiceId);
  return data ? invoiceEmbedHtml(data) : embedPlaceholderHtml('invoice', UNAVAILABLE);
}

export async function timeReportHtmlAction(
  pageId: string,
  props: TimeReportProps,
): Promise<string> {
  const found = await pageFor(pageId);
  if (!found) return embedPlaceholderHtml('time', UNAVAILABLE);
  const data = await loadTimeReport(found.actor, found.page, {
    projectId: String(props.projectId),
    from: String(props.from),
    to: String(props.to),
    groupBy: props.groupBy === 'user' ? 'user' : 'task',
    billableOnly: props.billableOnly === true,
  });
  return data ? timeReportHtml(data) : embedPlaceholderHtml('time', UNAVAILABLE);
}

export interface InvoiceChoice {
  id: string;
  number: string;
  status: string;
  clientName: string;
  totalCents: number;
  currency: string;
}

/** Invoices of the page's client, for the picker. Billing access only. */
export async function invoicesForPageAction(pageId: string): Promise<InvoiceChoice[]> {
  const found = await pageFor(pageId);
  if (!found || !canAccess(found.actor, { type: 'billing', orgId: found.actor.orgId }, 'read')) {
    return [];
  }
  const project = await getProjectById(found.page.projectId);
  if (!project) return [];
  const invoices = await listInvoices(found.actor.orgId, { clientId: project.clientId });
  return invoices.map((invoice) => ({
    id: invoice.id,
    number: invoice.number,
    status: invoice.status,
    clientName: invoice.clientName,
    totalCents: invoice.totalCents,
    currency: invoice.currency,
  }));
}
