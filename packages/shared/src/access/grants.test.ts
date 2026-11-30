import { describe, expect, it } from 'vitest';
import {
  canAccess,
  canSeeProjectTime,
  canSetPageVisibility,
  canShareWithClient,
} from './canAccess';
import type { Action, Actor, MemberGrants, MemberRole } from './types';
import { DEFAULT_MEMBER_GRANTS } from './types';

const ORG = 'org-1';
const owner: Actor = { id: 'u-owner', orgId: ORG, kind: 'staff', orgRole: 'owner' };
const admin: Actor = { id: 'u-admin', orgId: ORG, kind: 'staff', orgRole: 'admin' };
const member: Actor = { id: 'u-member', orgId: ORG, kind: 'staff', orgRole: 'member' };
const client: Actor = { id: 'u-client', orgId: ORG, kind: 'client', orgRole: null };

const NONE: MemberGrants = {
  edit: false,
  share: false,
  delete: false,
  seeTime: false,
  invite: false,
};
const only = (patch: Partial<MemberGrants>): MemberGrants => ({ ...NONE, ...patch });

const page = (membership: MemberRole | null, grants?: MemberGrants) =>
  ({
    type: 'page',
    orgId: ORG,
    projectId: 'p1',
    membership,
    grants,
    visibility: 'internal',
    published: false,
    authorId: 'someone-else',
  }) as const;
const task = (membership: MemberRole | null, grants?: MemberGrants) =>
  ({ type: 'task', orgId: ORG, projectId: 'p1', membership, grants, clientVisible: true }) as const;
const file = (membership: MemberRole | null, grants?: MemberGrants) =>
  ({
    type: 'attachment',
    orgId: ORG,
    projectId: 'p1',
    membership,
    grants,
    clientVisible: true,
  }) as const;

describe('member grants', () => {
  it('default grants keep members working as before, except inviting', () => {
    for (const action of ['read', 'write', 'delete'] as Action[]) {
      expect(canAccess(member, page('member'), action)).toBe(true);
      expect(canAccess(member, task('member'), action)).toBe(true);
      expect(canAccess(member, file('member'), action)).toBe(true);
    }
    expect(DEFAULT_MEMBER_GRANTS.invite).toBe(false);
    expect(canAccess(member, { type: 'members', orgId: ORG, membership: 'member' }, 'write')).toBe(
      false,
    );
  });

  it('without edit a member reads but changes nothing', () => {
    const g = only({ share: true, delete: true, seeTime: true });
    expect(canAccess(member, page('member', g), 'read')).toBe(true);
    for (const action of ['write', 'delete'] as Action[]) {
      expect(canAccess(member, page('member', g), action)).toBe(false);
      expect(canAccess(member, task('member', g), action)).toBe(false);
      expect(canAccess(member, file('member', g), action)).toBe(false);
    }
    expect(
      canAccess(member, { type: 'project', orgId: ORG, membership: 'member', grants: g }, 'write'),
    ).toBe(false);
    expect(canShareWithClient(member, { orgId: ORG, membership: 'member', grants: g })).toBe(false);
  });

  it('without delete a member edits but cannot remove', () => {
    const g = only({ edit: true, share: true });
    expect(canAccess(member, page('member', g), 'write')).toBe(true);
    expect(canAccess(member, page('member', g), 'delete')).toBe(false);
    expect(canAccess(member, task('member', g), 'delete')).toBe(false);
    expect(canAccess(member, file('member', g), 'delete')).toBe(false);
  });

  it('without share a member cannot show anything to the client', () => {
    const g = only({ edit: true, delete: true });
    const p = page('member', g);
    expect(canSetPageVisibility(member, p, 'client')).toBe(false);
    expect(canSetPageVisibility(member, p, 'public')).toBe(false);
    expect(canSetPageVisibility(member, p, 'internal')).toBe(true);
    expect(canShareWithClient(member, { orgId: ORG, membership: 'member', grants: g })).toBe(false);
  });

  it('time and inviting follow their grants', () => {
    const r = (g: MemberGrants) => ({ orgId: ORG, membership: 'member' as const, grants: g });
    expect(canSeeProjectTime(member, r(only({ seeTime: true })))).toBe(true);
    expect(canSeeProjectTime(member, r(NONE))).toBe(false);
    expect(
      canAccess(
        member,
        { type: 'members', orgId: ORG, membership: 'member', grants: only({ invite: true }) },
        'write',
      ),
    ).toBe(true);
  });

  it('grants never limit leads, owners or admins', () => {
    for (const subject of [owner, admin]) {
      expect(canAccess(subject, page('member', NONE), 'delete')).toBe(true);
      expect(canShareWithClient(subject, { orgId: ORG, membership: null, grants: NONE })).toBe(
        true,
      );
      expect(canSeeProjectTime(subject, { orgId: ORG, membership: null })).toBe(true);
    }
    expect(canAccess(member, page('lead', NONE), 'delete')).toBe(true);
    expect(canShareWithClient(member, { orgId: ORG, membership: 'lead', grants: NONE })).toBe(true);
  });

  it('grants never lift a client guest', () => {
    const all: MemberGrants = {
      edit: true,
      share: true,
      delete: true,
      seeTime: true,
      invite: true,
    };
    expect(canAccess(client, task('client_guest', all), 'write')).toBe(false);
    expect(canAccess(client, page('client_guest', all), 'read')).toBe(false); // internal page
    expect(
      canShareWithClient(client, { orgId: ORG, membership: 'client_guest', grants: all }),
    ).toBe(false);
    expect(canSeeProjectTime(client, { orgId: ORG, membership: 'client_guest', grants: all })).toBe(
      false,
    );
    expect(
      canAccess(
        client,
        { type: 'members', orgId: ORG, membership: 'client_guest', grants: all },
        'write',
      ),
    ).toBe(false);
  });
});
