import { canSeeProjectTime } from './canAccess';
import type { MemberGrants, MemberRole, Subject, Visibility } from './types';

/**
 * Who sees what in an invoice or time report placed in a document (build-plan
 * Phase 14). The block stores only ids; the data is filled in per viewer when the
 * page is shown, so these rules run on every render, never at insert time.
 *
 * - `full`: everything, as on the invoice or time screens.
 * - `client`: what the client may see: a sent invoice addressed to them; hour
 *   totals with no names, rates or amounts.
 * - `none`: a placeholder. Always the answer on a public link.
 */
export type EmbedView = 'full' | 'client' | 'none';

const CLIENT_PAGES: Visibility[] = ['client', 'public'];

export interface InvoiceEmbedContext {
  invoiceOrgId: string;
  invoiceStatus: 'draft' | 'sent' | 'paid' | 'void';
  /** Who the invoice is addressed to. */
  invoiceClientId: string;
  /** The client whose project the page belongs to. */
  pageClientId: string;
  pageVisibility: Visibility;
  /** The viewer's membership on the page's project. */
  membership: MemberRole | null;
}

export function invoiceEmbedView(subject: Subject, ctx: InvoiceEmbedContext): EmbedView {
  if (subject === null || subject.orgId !== ctx.invoiceOrgId) return 'none';
  if (subject.kind === 'staff') {
    // Invoices are a billing surface: owner and admin only, as everywhere else.
    return subject.orgRole === 'owner' || subject.orgRole === 'admin' ? 'full' : 'none';
  }
  // A guest belongs to the client through this project; the invoice must be that
  // client's own.
  const ownInvoice = ctx.membership === 'client_guest' && ctx.invoiceClientId === ctx.pageClientId;
  return ownInvoice && ctx.invoiceStatus !== 'draft' && CLIENT_PAGES.includes(ctx.pageVisibility)
    ? 'client'
    : 'none';
}

export interface TimeReportEmbedContext {
  orgId: string;
  reportProjectId: string;
  pageProjectId: string;
  pageVisibility: Visibility;
  membership: MemberRole | null;
  grants?: MemberGrants;
}

export function timeReportEmbedView(subject: Subject, ctx: TimeReportEmbedContext): EmbedView {
  if (subject === null || subject.orgId !== ctx.orgId) return 'none';
  // A report only ever covers the page's own project.
  if (ctx.reportProjectId !== ctx.pageProjectId) return 'none';
  if (
    canSeeProjectTime(subject, { orgId: ctx.orgId, membership: ctx.membership, grants: ctx.grants })
  ) {
    return 'full';
  }
  if (
    subject.kind === 'client' &&
    ctx.membership === 'client_guest' &&
    CLIENT_PAGES.includes(ctx.pageVisibility)
  ) {
    return 'client';
  }
  return 'none';
}
