import { describe, expect, it } from 'vitest';
import { canAccess, canSetPageVisibility } from './canAccess';
import type {
  Action,
  Actor,
  CommentResource,
  MemberGrants,
  MemberRole,
  PageResource,
  Visibility,
} from './types';

const ORG = 'org-1';
const OTHER_ORG = 'org-2';
const AUTHOR = 'user-author';

// --- actors ---------------------------------------------------------------
const owner: Actor = { id: 'u-owner', orgId: ORG, kind: 'staff', orgRole: 'owner' };
const admin: Actor = { id: 'u-admin', orgId: ORG, kind: 'staff', orgRole: 'admin' };
const staff: Actor = { id: 'u-staff', orgId: ORG, kind: 'staff', orgRole: 'member' };
const author: Actor = { id: AUTHOR, orgId: ORG, kind: 'staff', orgRole: 'member' };
const client: Actor = { id: 'u-client', orgId: ORG, kind: 'client', orgRole: null };

function page(
  visibility: Visibility,
  membership: MemberRole | null,
  over: Partial<PageResource> = {},
): PageResource {
  return {
    type: 'page',
    orgId: ORG,
    projectId: 'p-1',
    membership,
    visibility,
    published: false,
    authorId: AUTHOR,
    ...over,
  };
}

describe('canAccess — page visibility ladder (read)', () => {
  // [visibility, actor, membership, expected]
  const cases: Array<[Visibility, Actor, MemberRole | null, boolean]> = [
    // private: owner/admin yes; author (as member) yes; other staff members no; guest no
    ['private', owner, null, true],
    ['private', admin, null, true],
    ['private', author, 'member', true],
    ['private', author, 'lead', true],
    ['private', staff, 'member', false],
    ['private', staff, 'lead', false],
    ['private', staff, null, false], // staff not on the project
    ['private', client, 'client_guest', false],

    // internal: owner/admin + any staff member yes; guest no
    ['internal', owner, null, true],
    ['internal', admin, null, true],
    ['internal', staff, 'member', true],
    ['internal', staff, 'lead', true],
    ['internal', staff, null, false],
    ['internal', client, 'client_guest', false],

    // client: staff members yes; client guest yes; non-member staff no
    ['client', owner, null, true],
    ['client', staff, 'member', true],
    ['client', staff, null, false],
    ['client', client, 'client_guest', true],

    // public (unpublished): authenticated members/guests yes; non-member staff no
    ['public', staff, 'member', true],
    ['public', client, 'client_guest', true],
    ['public', staff, null, false],
  ];

  it.each(cases)('read %s as %o membership=%s → %s', (visibility, actor, membership, expected) => {
    expect(canAccess(actor, page(visibility, membership), 'read')).toBe(expected);
  });
});

describe('canAccess — page visibility ladder (write)', () => {
  const cases: Array<[Visibility, Actor, MemberRole | null, boolean]> = [
    ['private', owner, null, true],
    ['private', admin, null, true],
    ['private', author, 'member', true], // author writes own private
    ['private', staff, 'member', false], // non-author staff cannot write private
    ['private', client, 'client_guest', false],

    ['internal', owner, null, true],
    ['internal', staff, 'member', true],
    ['internal', staff, 'lead', true],
    ['internal', staff, null, false],
    ['internal', client, 'client_guest', false],

    ['client', staff, 'member', true],
    ['client', client, 'client_guest', false], // guests never write pages

    ['public', staff, 'member', true],
    ['public', client, 'client_guest', false],
  ];

  it.each(cases)('write %s as %o membership=%s → %s', (visibility, actor, membership, expected) => {
    expect(canAccess(actor, page(visibility, membership), 'write')).toBe(expected);
  });
});

describe('canAccess — public page publish gating (anonymous + world)', () => {
  const published = (over: Partial<PageResource> = {}) =>
    page('public', null, { published: true, publicUnlocked: true, publicExpired: false, ...over });

  it('anon can read a published, unlocked, unexpired public page', () => {
    expect(canAccess(null, published(), 'read')).toBe(true);
  });
  it('anon cannot read an unpublished public page', () => {
    expect(canAccess(null, published({ published: false }), 'read')).toBe(false);
  });
  it('anon cannot read a password-locked public page', () => {
    expect(canAccess(null, published({ publicUnlocked: false }), 'read')).toBe(false);
  });
  it('anon cannot read an expired public page', () => {
    expect(canAccess(null, published({ publicExpired: true }), 'read')).toBe(false);
  });
  it('anon can never write', () => {
    expect(canAccess(null, published(), 'write')).toBe(false);
  });
  it('a published public page is readable across orgs', () => {
    const crossOrgStaff: Actor = { ...staff, orgId: OTHER_ORG };
    expect(canAccess(crossOrgStaff, published(), 'read')).toBe(true);
  });
  it('a logged-in non-member staff can read a published public page', () => {
    expect(canAccess(staff, published(), 'read')).toBe(true);
  });
});

describe('canAccess — tasks', () => {
  const task = (clientVisible: boolean, membership: MemberRole | null) =>
    ({ type: 'task', orgId: ORG, projectId: 'p-1', membership, clientVisible }) as const;

  it('owner/admin read+write any task', () => {
    expect(canAccess(owner, task(false, null), 'read')).toBe(true);
    expect(canAccess(admin, task(false, null), 'write')).toBe(true);
  });
  it('staff member reads and writes tasks', () => {
    expect(canAccess(staff, task(false, 'member'), 'read')).toBe(true);
    expect(canAccess(staff, task(false, 'member'), 'write')).toBe(true);
  });
  it('client guest reads only client-visible tasks, never writes', () => {
    expect(canAccess(client, task(true, 'client_guest'), 'read')).toBe(true);
    expect(canAccess(client, task(false, 'client_guest'), 'read')).toBe(false);
    expect(canAccess(client, task(true, 'client_guest'), 'write')).toBe(false);
  });
  it('non-member staff cannot read tasks', () => {
    expect(canAccess(staff, task(true, null), 'read')).toBe(false);
  });
});

describe('canAccess — comments follow the parent', () => {
  const comment = (
    parent: CommentResource['parent'],
    membership: MemberRole | null,
    over: Partial<CommentResource> = {},
  ): CommentResource => ({
    type: 'comment',
    orgId: ORG,
    projectId: 'p-1',
    membership,
    authorId: 'c-author',
    parent,
    ...over,
  });

  const internalPageParent = {
    type: 'page',
    visibility: 'internal',
    published: false,
    authorId: AUTHOR,
  } as const;
  const clientPageParent = {
    type: 'page',
    visibility: 'client',
    published: false,
    authorId: AUTHOR,
  } as const;
  const visibleTaskParent = { type: 'task', clientVisible: true } as const;
  const hiddenTaskParent = { type: 'task', clientVisible: false } as const;

  it('guest cannot read a comment on an internal page', () => {
    expect(canAccess(client, comment(internalPageParent, 'client_guest'), 'read')).toBe(false);
  });
  it('guest reads and writes comments on a client page', () => {
    expect(canAccess(client, comment(clientPageParent, 'client_guest'), 'read')).toBe(true);
    expect(canAccess(client, comment(clientPageParent, 'client_guest'), 'write')).toBe(true);
  });
  it('guest reads/writes comments on a client-visible task but not a hidden one', () => {
    expect(canAccess(client, comment(visibleTaskParent, 'client_guest'), 'write')).toBe(true);
    expect(canAccess(client, comment(hiddenTaskParent, 'client_guest'), 'read')).toBe(false);
  });
  it('staff member comments on internal pages', () => {
    expect(canAccess(staff, comment(internalPageParent, 'member'), 'write')).toBe(true);
  });
  it('an author may delete their own comment; a stranger may not', () => {
    const mine = comment(clientPageParent, 'member', { authorId: staff.id });
    const theirs = comment(clientPageParent, 'member', { authorId: 'someone-else' });
    expect(canAccess(staff, mine, 'delete')).toBe(true);
    expect(canAccess(staff, theirs, 'delete')).toBe(false);
  });
  it('owner may delete any comment', () => {
    const theirs = comment(clientPageParent, null, { authorId: 'someone-else' });
    expect(canAccess(owner, theirs, 'delete')).toBe(true);
  });
});

describe('canAccess — projects, clients, org, secrets, billing', () => {
  it('project: guests read, staff members write, only owner/admin delete', () => {
    const proj = (m: MemberRole | null) =>
      ({ type: 'project', orgId: ORG, membership: m }) as const;
    expect(canAccess(client, proj('client_guest'), 'read')).toBe(true);
    expect(canAccess(client, proj('client_guest'), 'write')).toBe(false);
    expect(canAccess(staff, proj('member'), 'write')).toBe(true);
    expect(canAccess(staff, proj('member'), 'delete')).toBe(false);
    expect(canAccess(admin, proj(null), 'delete')).toBe(true);
  });

  it('client: owner/admin full; staff read only where they have a project; guests none', () => {
    const cli = (has: boolean) =>
      ({ type: 'client', orgId: ORG, actorHasProjectInClient: has }) as const;
    expect(canAccess(admin, cli(false), 'write')).toBe(true);
    expect(canAccess(staff, cli(true), 'read')).toBe(true);
    expect(canAccess(staff, cli(false), 'read')).toBe(false);
    expect(canAccess(staff, cli(true), 'write')).toBe(false);
    expect(canAccess(client, cli(true), 'read')).toBe(false);
  });

  it('org: any staff reads; owner/admin write; only owner deletes; clients excluded', () => {
    const org = { type: 'org', orgId: ORG } as const;
    expect(canAccess(staff, org, 'read')).toBe(true);
    expect(canAccess(staff, org, 'write')).toBe(false);
    expect(canAccess(admin, org, 'write')).toBe(true);
    expect(canAccess(admin, org, 'delete')).toBe(false);
    expect(canAccess(owner, org, 'delete')).toBe(true);
    expect(canAccess(client, org, 'read')).toBe(false);
  });

  it('orgSecrets (SMTP): owner only', () => {
    const secrets = { type: 'orgSecrets', orgId: ORG } as const;
    expect(canAccess(owner, secrets, 'read')).toBe(true);
    expect(canAccess(owner, secrets, 'write')).toBe(true);
    expect(canAccess(admin, secrets, 'read')).toBe(false);
    expect(canAccess(admin, secrets, 'write')).toBe(false);
  });

  it('billing: owner/admin only', () => {
    const billing = { type: 'billing', orgId: ORG } as const;
    expect(canAccess(admin, billing, 'read')).toBe(true);
    expect(canAccess(staff, billing, 'read')).toBe(false);
    expect(canAccess(client, billing, 'read')).toBe(false);
  });
});

describe('canAccess — cross-org isolation', () => {
  const actions: Action[] = ['read', 'write', 'delete'];
  it.each(actions)('owner of another org is denied %s on this org’s internal page', (action) => {
    const foreignOwner: Actor = { id: 'x', orgId: OTHER_ORG, kind: 'staff', orgRole: 'owner' };
    expect(canAccess(foreignOwner, page('internal', null), action)).toBe(false);
  });
  it('foreign owner denied on org settings and billing', () => {
    const foreignOwner: Actor = { id: 'x', orgId: OTHER_ORG, kind: 'staff', orgRole: 'owner' };
    expect(canAccess(foreignOwner, { type: 'org', orgId: ORG }, 'read')).toBe(false);
    expect(canAccess(foreignOwner, { type: 'billing', orgId: ORG }, 'read')).toBe(false);
  });
});

describe('canAccess — attachments', () => {
  const file = (membership: MemberRole | null, clientVisible: boolean) => ({
    type: 'attachment' as const,
    orgId: ORG,
    projectId: 'p-1',
    membership,
    clientVisible,
  });
  const cases: Array<[string, Actor, MemberRole | null, boolean, Action, boolean]> = [
    ['owner', owner, null, false, 'delete', true],
    ['admin', admin, null, false, 'write', true],
    ['staff member', staff, 'member', false, 'read', true],
    ['staff member', staff, 'member', false, 'write', true],
    ['staff member', staff, 'member', false, 'delete', true],
    ['staff lead', staff, 'lead', false, 'delete', true],
    ['staff outsider', staff, null, true, 'read', false],
    ['staff as guest, hidden', staff, 'client_guest', false, 'read', false],
    ['guest, hidden', client, 'client_guest', false, 'read', false],
    ['guest, shared', client, 'client_guest', true, 'read', true],
    ['guest, shared', client, 'client_guest', true, 'write', false],
    ['guest, shared', client, 'client_guest', true, 'delete', false],
  ];
  it.each(cases)('%s', (_label, actor, membership, visible, action, expected) => {
    expect(canAccess(actor, file(membership, visible), action)).toBe(expected);
  });
});

describe('canAccess — members', () => {
  const cases: Array<[Actor, MemberRole | null, Action, boolean]> = [
    [owner, null, 'write', true],
    [admin, null, 'write', true],
    [staff, 'lead', 'write', true],
    [staff, 'member', 'write', false],
    [staff, 'member', 'read', true],
    [staff, null, 'read', false],
    [staff, 'client_guest', 'read', false],
    [client, 'client_guest', 'read', false],
    [client, 'lead', 'write', false],
  ];
  it.each(cases)('%o %s %s → %s', (actor, membership, action, expected) => {
    expect(canAccess(actor, { type: 'members', orgId: ORG, membership }, action)).toBe(expected);
  });
});

describe('canAccess — a client user never gains staff access', () => {
  it.each(['lead', 'member'] as const)('client with membership %s', (membership) => {
    expect(canAccess(client, page('internal', membership), 'read')).toBe(false);
    expect(canAccess(client, page('client', membership), 'write')).toBe(false);
    const project = { type: 'project' as const, orgId: ORG, membership };
    expect(canAccess(client, project, 'write')).toBe(false);
    const task = {
      type: 'task' as const,
      orgId: ORG,
      projectId: 'p-1',
      membership,
      clientVisible: false,
    };
    expect(canAccess(client, task, 'read')).toBe(false);
  });
  it('ignores an org role on a client user', () => {
    const rogue: Actor = { ...client, orgRole: 'admin' };
    expect(canAccess(rogue, { type: 'billing', orgId: ORG }, 'read')).toBe(false);
  });
});

describe('canSetPageVisibility — only the author makes a page private', () => {
  const cases: Array<[string, Actor, MemberRole | null, Visibility, boolean]> = [
    ['author', author, 'member', 'private', true],
    ['another member', staff, 'member', 'private', false],
    ['a lead', staff, 'lead', 'private', false],
    ['an owner', owner, null, 'private', false],
    ['an admin', admin, null, 'private', false],
    ['another member', staff, 'member', 'internal', true],
    ['an owner', owner, null, 'client', true],
    ['a guest', client, 'client_guest', 'internal', false],
  ];
  it.each(cases)('%s → %s: %s', (_who, actor, membership, target, expected) => {
    expect(canSetPageVisibility(actor, page('internal', membership), target)).toBe(expected);
  });

  it('lets an owner take someone’s private page back to internal', () => {
    expect(canSetPageVisibility(owner, page('private', null), 'internal')).toBe(true);
  });
});

describe('canAccess — images inside a document or comment', () => {
  const image = (container: PageResource | CommentResource, clientVisible = false) => ({
    type: 'attachment' as const,
    orgId: ORG,
    projectId: 'p-1',
    membership: container.membership,
    clientVisible,
    container,
  });

  it('a guest sees images on a client page, though the file itself is not shared', () => {
    expect(canAccess(client, image(page('client', 'client_guest')), 'read')).toBe(true);
  });

  it('a guest never sees images on an internal page', () => {
    expect(canAccess(client, image(page('internal', 'client_guest')), 'read')).toBe(false);
  });

  it('anyone may load images on a published, unlocked public page', () => {
    const open = page('public', null, { published: true, publicUnlocked: true });
    expect(canAccess(null, image(open), 'read')).toBe(true);
  });

  it('nobody signed out loads images on an unpublished or locked public page', () => {
    expect(canAccess(null, image(page('public', null)), 'read')).toBe(false);
    const locked = page('public', null, { published: true, publicUnlocked: false });
    expect(canAccess(null, image(locked), 'read')).toBe(false);
    const expired = page('public', null, {
      published: true,
      publicUnlocked: true,
      publicExpired: true,
    });
    expect(canAccess(null, image(expired), 'read')).toBe(false);
  });

  it('nobody signed out uploads, even onto a public page', () => {
    const open = page('public', null, { published: true, publicUnlocked: true });
    expect(canAccess(null, image(open), 'write')).toBe(false);
  });

  it('images in a private page stay with its author', () => {
    expect(canAccess(staff, image(page('private', 'member')), 'read')).toBe(false);
    expect(canAccess(author, image(page('private', 'member')), 'read')).toBe(true);
  });

  it('an image on a comment follows the comment', () => {
    const onClientTask: CommentResource = {
      type: 'comment',
      orgId: ORG,
      projectId: 'p-1',
      membership: 'client_guest',
      authorId: 'someone',
      parent: { type: 'task', clientVisible: true },
    };
    expect(canAccess(client, image(onClientTask), 'read')).toBe(true);
    expect(
      canAccess(
        client,
        image({ ...onClientTask, parent: { type: 'task', clientVisible: false } }),
        'read',
      ),
    ).toBe(false);
    expect(canAccess(client, image(onClientTask), 'write')).toBe(false);
    expect(canAccess(client, image({ ...onClientTask, authorId: client.id }), 'write')).toBe(true);
  });

  it('never crosses organizations', () => {
    const elsewhere = page('client', 'client_guest', { orgId: OTHER_ORG });
    expect(canAccess(client, image(elsewhere), 'read')).toBe(false);
  });
});

describe('canAccess — API tokens', () => {
  const token = (ownerId: string, orgId = ORG) => ({ type: 'apiToken' as const, orgId, ownerId });
  const cases: Array<[string, Actor, string, Action, boolean]> = [
    ['staff makes their own', staff, staff.id, 'write', true],
    ['staff lists their own', staff, staff.id, 'read', true],
    ['staff revokes their own', staff, staff.id, 'delete', true],
    ['staff can’t see another’s', staff, admin.id, 'read', false],
    ['staff can’t revoke another’s', staff, admin.id, 'delete', false],
    ['admin can’t see another’s', admin, staff.id, 'read', false],
    ['admin can’t revoke another’s', admin, staff.id, 'delete', false],
    ['owner sees anyone’s', owner, staff.id, 'read', true],
    ['owner revokes anyone’s', owner, staff.id, 'delete', true],
    ['owner can’t mint for someone else', owner, staff.id, 'write', false],
    ['a client never makes one', client, client.id, 'write', false],
    ['a client never reads one', client, client.id, 'read', false],
  ];
  it.each(cases)('%s', (_label, actor, ownerId, action, expected) => {
    expect(canAccess(actor, token(ownerId), action)).toBe(expected);
  });

  it('never crosses organizations or serves anonymous visitors', () => {
    expect(canAccess(owner, token(owner.id, OTHER_ORG), 'read')).toBe(false);
    expect(canAccess(null, token(owner.id), 'read')).toBe(false);
  });
});

describe('canAccess — linked repositories', () => {
  const repo = (
    membership: MemberRole | null,
    over: Partial<{ orgId: string; grants: MemberGrants }> = {},
  ) => ({
    type: 'projectRepo' as const,
    orgId: ORG,
    membership,
    ...over,
  });
  const readOnly = { edit: false, share: false, delete: false, seeTime: true, invite: false };
  const cases: Array<[string, Actor, MemberRole | null, Action, boolean]> = [
    ['owner reads any project’s repo', owner, null, 'read', true],
    ['owner links repos', owner, null, 'write', true],
    ['admin links repos', admin, null, 'write', true],
    ['lead links repos', staff, 'lead', 'write', true],
    ['member reads code', staff, 'member', 'read', true],
    ['member with edit links repos', staff, 'member', 'write', true],
    ['member unlinks repos', staff, 'member', 'delete', true],
    ['staff off the project sees nothing', staff, null, 'read', false],
    ['client guest never reads repos', client, 'client_guest', 'read', false],
    ['client guest never links repos', client, 'client_guest', 'write', false],
  ];
  it.each(cases)('%s', (_label, actor, membership, action, expected) => {
    expect(canAccess(actor, repo(membership), action)).toBe(expected);
  });

  it('a read-only member reads code but can’t change links', () => {
    expect(canAccess(staff, repo('member', { grants: readOnly }), 'read')).toBe(true);
    expect(canAccess(staff, repo('member', { grants: readOnly }), 'write')).toBe(false);
  });

  it('never crosses organizations', () => {
    expect(canAccess(owner, repo(null, { orgId: OTHER_ORG }), 'read')).toBe(false);
  });
});
