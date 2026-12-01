import 'server-only';
import { getInvoiceWithItems, getMembership, getProjectById, projectTimeReport } from '@radiona/db';
import {
  invoiceEmbedView,
  isUuid,
  timeReportEmbedView,
  type Subject,
  type Visibility,
} from '@radiona/shared';
import {
  embedPlaceholderHtml,
  findEmbedPlaceholders,
  replaceEmbedPlaceholders,
  invoiceEmbedHtml,
  timeReportHtml,
  type InvoiceEmbedData,
  type TimeReportData,
} from './embed-html';

/**
 * Filling invoices and time reports into documents, per viewer (build-plan Phase
 * 14). A block stores only ids; these load the data and cut it with the rules in
 * packages/shared/src/access/embeds.ts. Anything the viewer may not see comes
 * back as null and renders as a placeholder.
 */

export interface EmbedPage {
  orgId: string;
  projectId: string;
  visibility: Visibility;
}

export interface TimeReportProps {
  projectId: string;
  from: string;
  to: string;
  groupBy: 'task' | 'user';
  billableOnly: boolean;
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;

async function membershipOf(subject: Subject, projectId: string) {
  if (!subject) return { role: null, grants: undefined };
  return getMembership(projectId, subject.id);
}

export async function loadInvoiceEmbed(
  subject: Subject,
  page: EmbedPage,
  invoiceId: string,
): Promise<InvoiceEmbedData | null> {
  if (!subject || !isUuid(invoiceId)) return null;
  const found = await getInvoiceWithItems(invoiceId);
  if (!found || found.invoice.archivedAt) return null;
  const { invoice, items } = found;
  const [{ role }, project] = await Promise.all([
    membershipOf(subject, page.projectId),
    getProjectById(page.projectId),
  ]);
  if (!project) return null;
  const view = invoiceEmbedView(subject, {
    invoiceOrgId: invoice.orgId,
    invoiceStatus: invoice.status,
    invoiceClientId: invoice.clientId,
    pageClientId: project.clientId,
    pageVisibility: page.visibility,
    membership: role,
  });
  if (view === 'none') return null;
  return {
    view,
    id: invoice.id,
    number: invoice.number,
    status: invoice.status,
    clientName: invoice.clientName,
    issueDate: invoice.issueDate,
    dueDate: invoice.dueDate,
    currency: invoice.currency,
    items: items.map((item) => ({
      description: item.description,
      quantity: item.quantity,
      amountCents: item.amountCents,
    })),
    subtotalCents: invoice.subtotalCents,
    taxCents: invoice.taxCents,
    totalCents: invoice.totalCents,
  };
}

export async function loadTimeReport(
  subject: Subject,
  page: EmbedPage,
  props: TimeReportProps,
): Promise<TimeReportData | null> {
  if (!subject || !isUuid(props.projectId)) return null;
  const { role, grants } = await membershipOf(subject, page.projectId);
  const view = timeReportEmbedView(subject, {
    orgId: page.orgId,
    reportProjectId: props.projectId,
    pageProjectId: page.projectId,
    pageVisibility: page.visibility,
    membership: role,
    grants,
  });
  if (view === 'none') return null;

  const from = DAY.test(props.from) ? props.from : '';
  const to = DAY.test(props.to) ? props.to : '';
  // The client never sees who logged what; their report is always by task.
  const groupBy = view === 'client' ? 'task' : props.groupBy;
  const rows = await projectTimeReport(page.projectId, {
    from: from ? new Date(`${from}T00:00:00Z`) : undefined,
    // Inclusive: up to the end of the last day.
    to: to ? new Date(new Date(`${to}T00:00:00Z`).getTime() + 86_400_000) : undefined,
    groupBy,
    billableOnly: props.billableOnly,
  });
  const totalMinutes = rows.reduce((sum, row) => sum + row.totalMinutes, 0);
  const billableMinutes = rows.reduce((sum, row) => sum + row.billableMinutes, 0);
  return {
    view,
    from,
    to,
    groupBy,
    billableOnly: props.billableOnly,
    rows: rows.map(({ label, totalMinutes: total, billableMinutes: billable }) => ({
      label,
      totalMinutes: total,
      billableMinutes: billable,
    })),
    totalMinutes,
    billableMinutes,
  };
}

const UNAVAILABLE = 'Not available here.';

/**
 * Replace every embed placeholder in rendered snapshot HTML with what `subject`
 * may see. `subject` null is an anonymous public reader: always placeholders.
 */
export async function hydrateEmbeds(
  html: string,
  subject: Subject,
  page: EmbedPage,
): Promise<string> {
  const found = findEmbedPlaceholders(html);
  if (found.length === 0) return html;
  const rendered = await Promise.all(
    found.map(async ({ kind, attrs }) => {
      if (kind === 'invoice') {
        const data = await loadInvoiceEmbed(subject, page, attrs.ref ?? '');
        return data ? invoiceEmbedHtml(data) : embedPlaceholderHtml('invoice', UNAVAILABLE);
      }
      const data = await loadTimeReport(subject, page, {
        projectId: attrs.ref ?? '',
        from: attrs.from ?? '',
        to: attrs.to ?? '',
        groupBy: attrs['group-by'] === 'user' ? 'user' : 'task',
        billableOnly: attrs['billable-only'] === '1',
      });
      return data ? timeReportHtml(data) : embedPlaceholderHtml('time', UNAVAILABLE);
    }),
  );
  return replaceEmbedPlaceholders(html, rendered);
}
