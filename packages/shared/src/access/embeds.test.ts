import { describe, expect, it } from 'vitest';
import {
  invoiceEmbedView,
  timeReportEmbedView,
  type EmbedView,
  type InvoiceEmbedContext,
  type TimeReportEmbedContext,
} from './embeds';
import type { Actor, Subject } from './types';

const ORG = 'org-1';
const owner: Actor = { id: 'u-owner', orgId: ORG, kind: 'staff', orgRole: 'owner' };
const admin: Actor = { id: 'u-admin', orgId: ORG, kind: 'staff', orgRole: 'admin' };
const staff: Actor = { id: 'u-staff', orgId: ORG, kind: 'staff', orgRole: 'member' };
const client: Actor = { id: 'u-client', orgId: ORG, kind: 'client', orgRole: null };
const stranger: Actor = { id: 'u-x', orgId: 'org-2', kind: 'staff', orgRole: 'owner' };

describe('invoice embeds', () => {
  const ctx = (over: Partial<InvoiceEmbedContext> = {}): InvoiceEmbedContext => ({
    invoiceOrgId: ORG,
    invoiceStatus: 'sent',
    invoiceClientId: 'c-1',
    pageClientId: 'c-1',
    pageVisibility: 'client',
    membership: 'client_guest',
    ...over,
  });
  const cases: Array<[string, Subject, Partial<InvoiceEmbedContext>, EmbedView]> = [
    ['owner sees it all', owner, { membership: null }, 'full'],
    ['admin sees it all', admin, { membership: null }, 'full'],
    ['admin sees drafts too', admin, { membership: null, invoiceStatus: 'draft' }, 'full'],
    ['a member has no billing access', staff, { membership: 'member' }, 'none'],
    ['a lead has no billing access', staff, { membership: 'lead' }, 'none'],
    ['client sees their sent invoice', client, {}, 'client'],
    ['client sees it paid', client, { invoiceStatus: 'paid' }, 'client'],
    ['client never sees a draft', client, { invoiceStatus: 'draft' }, 'none'],
    ['client: not on an internal page', client, { pageVisibility: 'internal' }, 'none'],
    ['client: never another client’s invoice', client, { invoiceClientId: 'c-2' }, 'none'],
    ['client must be a guest on the project', client, { membership: null }, 'none'],
    ['anonymous public readers see nothing', null, { pageVisibility: 'public' }, 'none'],
    ['never across organizations', stranger, { membership: null }, 'none'],
  ];
  it.each(cases)('%s', (_label, subject, over, expected) => {
    expect(invoiceEmbedView(subject, ctx(over))).toBe(expected);
  });
});

describe('time report embeds', () => {
  const ctx = (over: Partial<TimeReportEmbedContext> = {}): TimeReportEmbedContext => ({
    orgId: ORG,
    reportProjectId: 'p-1',
    pageProjectId: 'p-1',
    pageVisibility: 'client',
    membership: 'member',
    ...over,
  });
  const noTime = { edit: true, share: true, delete: true, seeTime: false, invite: false };
  const cases: Array<[string, Subject, Partial<TimeReportEmbedContext>, EmbedView]> = [
    ['owner sees everyone’s time', owner, { membership: null }, 'full'],
    ['a member with the time grant sees it all', staff, {}, 'full'],
    ['a member without it sees nothing', staff, { grants: noTime }, 'none'],
    ['staff off the project sees nothing', staff, { membership: null }, 'none'],
    ['client sees totals on a client page', client, { membership: 'client_guest' }, 'client'],
    [
      'client: nothing on an internal page',
      client,
      { membership: 'client_guest', pageVisibility: 'internal' },
      'none',
    ],
    ['nobody: another project’s report', owner, { reportProjectId: 'p-2' }, 'none'],
    ['anonymous public readers see nothing', null, { pageVisibility: 'public' }, 'none'],
    ['never across organizations', stranger, { membership: null }, 'none'],
  ];
  it.each(cases)('%s', (_label, subject, over, expected) => {
    expect(timeReportEmbedView(subject, ctx(over))).toBe(expected);
  });
});
