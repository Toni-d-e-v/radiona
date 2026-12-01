import type {
  Action,
  Actor,
  AttachmentResource,
  CommentResource,
  MemberGrants,
  MemberRole,
  PageResource,
  Resource,
  Subject,
  TaskResource,
  Visibility,
} from './types';
import { DEFAULT_MEMBER_GRANTS } from './types';

/**
 * The single authorization gate. Every server read and mutation — in the web
 * app AND the collab server — routes through this. It is pure: callers load the
 * acting user's org role and their `membership` role in the relevant project,
 * then ask. Hiding UI is never the boundary; this is.
 *
 * See build-plan.md §5 for the model this encodes.
 */
export function canAccess(subject: Subject, resource: Resource, action: Action): boolean {
  // An image inside a document or a comment follows its container, which may be a
  // public page readable without signing in — so this comes before the guards.
  if (resource.type === 'attachment' && resource.container) {
    return canAccessContained(subject, resource.container, action);
  }

  // A published, unlocked, unexpired public page is world-readable — by anyone,
  // authenticated or not, in any org. This must be checked before the org guard.
  if (resource.type === 'page' && action === 'read' && publicPageReadableAnon(resource)) {
    return true;
  }

  // Beyond that, unauthenticated visitors can do nothing.
  if (subject === null) return false;

  // No cross-org access to anything else.
  if (subject.orgId !== resource.orgId) return false;

  switch (resource.type) {
    case 'page':
      return canAccessPage(subject, resource, action);
    case 'task':
      return canAccessTask(subject, resource, action);
    case 'attachment':
      return canAccessAttachment(subject, resource, action);
    case 'members':
      return canManageMembers(subject, resource.membership, action, resource.grants);
    case 'comment':
      return canAccessComment(subject, resource, action);
    case 'project':
      return canAccessProject(subject, resource.membership, action, resource.grants);
    case 'client':
      return canAccessClient(subject, resource.actorHasProjectInClient ?? false, action);
    case 'org':
      // Read: any staff. Write: owner/admin. Delete (the org): owner only.
      if (subject.kind !== 'staff') return false;
      if (action === 'read') return true;
      if (action === 'delete') return isOwner(subject);
      return isOwnerAdmin(subject);
    case 'orgSecrets':
      // SMTP + secrets: owner only, read or write. Admins are excluded.
      return isOwner(subject);
    case 'billing':
      // Invoices, time reports: owner/admin.
      return isOwnerAdmin(subject);
    case 'projectRepo':
      // The team reads code on its projects; linking, unlinking and syncing need
      // write access to the project. Guests are out even though they're members.
      if (subject.kind !== 'staff' || isClientGuest(resource.membership)) return false;
      return canAccessProject(
        subject,
        resource.membership,
        action === 'read' ? 'read' : 'write',
        resource.grants,
      );
    case 'apiToken':
      // Staff make and manage their own tokens; the owner may also revoke anyone's.
      if (subject.kind !== 'staff') return false;
      if (subject.id === resource.ownerId) return true;
      return action !== 'write' && isOwner(subject);
  }
}

// --- role helpers ---------------------------------------------------------

const isOwner = (a: Actor): boolean => a.kind === 'staff' && a.orgRole === 'owner';
const isOwnerAdmin = (a: Actor): boolean =>
  isOwner(a) || (a.kind === 'staff' && a.orgRole === 'admin');
/** A client-kind user never gains staff access, whatever their membership row says. */
const isStaffMember = (a: Actor, m: MemberRole | null): boolean =>
  a.kind === 'staff' && (m === 'lead' || m === 'member');
const isClientGuest = (m: MemberRole | null): boolean => m === 'client_guest';

// --- pages ----------------------------------------------------------------

function publicPageReadableAnon(page: PageResource): boolean {
  return (
    page.visibility === 'public' &&
    page.published &&
    !page.publicExpired &&
    (page.publicUnlocked ?? false)
  );
}

function canReadPageAs(subject: Actor, page: PageResource): boolean {
  if (isOwnerAdmin(subject)) return true;
  const staffMember = isStaffMember(subject, page.membership);
  const guest = isClientGuest(page.membership);
  const isAuthor = page.authorId !== null && subject.id === page.authorId;

  switch (page.visibility) {
    case 'private':
      return staffMember && isAuthor;
    case 'internal':
      return staffMember;
    case 'client':
      return staffMember || guest;
    case 'public':
      // Authenticated members/guests can read public pages even before publish.
      return staffMember || guest;
  }
}

function canWritePageAs(subject: Actor, page: PageResource): boolean {
  if (isOwnerAdmin(subject)) return true;
  if (!isStaffMember(subject, page.membership)) return false; // guests never write pages
  if (!grantsFor(page.membership, page.grants).edit) return false;
  if (page.visibility === 'private') {
    return page.authorId !== null && subject.id === page.authorId;
  }
  return true;
}

function canAccessPage(subject: Actor, page: PageResource, action: Action): boolean {
  if (action === 'read') return canReadPageAs(subject, page);
  if (!canWritePageAs(subject, page)) return false;
  return (
    action !== 'delete' || isOwnerAdmin(subject) || grantsFor(page.membership, page.grants).delete
  );
}

/**
 * Whether the subject may move a page to `target` visibility. Private means "only
 * the author": nobody else may make someone's page private, owners included.
 */
export function canSetPageVisibility(
  subject: Subject,
  page: PageResource,
  target: Visibility,
): boolean {
  if (!canAccess(subject, page, 'write')) return false;
  // Client and Public show the page to people outside the team.
  if ((target === 'client' || target === 'public') && !canShareWithClient(subject, page)) {
    return false;
  }
  if (target !== 'private') return true;
  return subject !== null && page.authorId !== null && subject.id === page.authorId;
}

// --- tasks ----------------------------------------------------------------

function canAccessTask(subject: Actor, task: TaskResource, action: Action): boolean {
  if (isOwnerAdmin(subject)) return true;
  const staffMember = isStaffMember(subject, task.membership);
  const guest = isClientGuest(task.membership);
  if (action === 'read') {
    return staffMember || (guest && task.clientVisible);
  }
  if (!staffMember) return false;
  const grants = grantsFor(task.membership, task.grants);
  return action === 'delete' ? grants.edit && grants.delete : grants.edit;
}

// --- comments -------------------------------------------------------------

function canReadParent(subject: Actor, resource: CommentResource): boolean {
  if (resource.parent.type === 'page') {
    const asPage: PageResource = {
      type: 'page',
      orgId: resource.orgId,
      projectId: resource.projectId,
      membership: resource.membership,
      visibility: resource.parent.visibility,
      published: resource.parent.published,
      authorId: resource.parent.authorId,
    };
    return canReadPageAs(subject, asPage);
  }
  const asTask: TaskResource = {
    type: 'task',
    orgId: resource.orgId,
    projectId: resource.projectId,
    membership: resource.membership,
    clientVisible: resource.parent.clientVisible,
  };
  return canAccessTask(subject, asTask, 'read');
}

function canAccessComment(subject: Actor, resource: CommentResource, action: Action): boolean {
  const parentReadable = canReadParent(subject, resource);

  if (action === 'read') return parentReadable;

  if (action === 'delete') {
    // Author may remove their own comment; owner/admin may remove any.
    if (isOwnerAdmin(subject)) return true;
    return resource.authorId !== null && subject.id === resource.authorId;
  }

  // write (create/reply): must be able to read the parent, and either be staff
  // on the project or a client guest (guests can only ever read guest-visible
  // parents, so parentReadable already constrains them correctly).
  if (!parentReadable) return false;
  if (isOwnerAdmin(subject)) return true;
  return isStaffMember(subject, resource.membership) || isClientGuest(resource.membership);
}

// --- projects & clients ---------------------------------------------------

// --- attachments ----------------------------------------------------------

function canAccessContained(
  subject: Subject,
  container: PageResource | CommentResource,
  action: Action,
): boolean {
  if (action === 'read') return canAccess(subject, container, 'read');
  // Adding or removing an image is editing the document, or the comment's own
  // business (its author, or an owner/admin).
  return canAccess(subject, container, container.type === 'page' ? 'write' : 'delete');
}

function canAccessAttachment(subject: Actor, file: AttachmentResource, action: Action): boolean {
  if (isOwnerAdmin(subject)) return true;
  if (isStaffMember(subject, file.membership)) {
    if (action === 'read') return true;
    const grants = grantsFor(file.membership, file.grants);
    return action === 'delete' ? grants.edit && grants.delete : grants.edit;
  }
  return action === 'read' && isClientGuest(file.membership) && file.clientVisible;
}

// --- project membership ---------------------------------------------------

/** Members list: staff on the project may read it; owner/admin and leads change it. */
function canManageMembers(
  subject: Actor,
  membership: MemberRole | null,
  action: Action,
  grants?: MemberGrants,
): boolean {
  if (isOwnerAdmin(subject)) return true;
  if (!isStaffMember(subject, membership)) return false;
  return action === 'read' || membership === 'lead' || grantsFor(membership, grants).invite;
}

function canAccessProject(
  subject: Actor,
  membership: MemberRole | null,
  action: Action,
  grants?: MemberGrants,
): boolean {
  if (isOwnerAdmin(subject)) return true;
  if (action === 'read') {
    return isStaffMember(subject, membership) || isClientGuest(membership);
  }
  if (action === 'delete') return false; // only owner/admin, handled above
  // write: staff project members (leads and members) may edit their project.
  return isStaffMember(subject, membership) && grantsFor(membership, grants).edit;
}

function canAccessClient(subject: Actor, hasProjectInClient: boolean, action: Action): boolean {
  if (isOwnerAdmin(subject)) return true;
  if (subject.kind !== 'staff') return false; // client guests get no client-level access
  return action === 'read' && hasProjectInClient;
}

// --- member grants ----------------------------------------------------------

const ALL_GRANTS: MemberGrants = {
  edit: true,
  share: true,
  delete: true,
  seeTime: true,
  invite: true,
};

/** The grants that apply: leads have all, members their own (or the defaults). */
export function grantsFor(membership: MemberRole | null, grants?: MemberGrants): MemberGrants {
  if (membership === 'lead') return ALL_GRANTS;
  if (membership === 'member') return grants ?? DEFAULT_MEMBER_GRANTS;
  return { edit: false, share: false, delete: false, seeTime: false, invite: false };
}

/**
 * Whether the subject may show something on this project to the client: set a
 * page to Client or Public, publish it, or make a task or file client-visible.
 */
export function canShareWithClient(
  subject: Subject,
  resource: { orgId: string; membership: MemberRole | null; grants?: MemberGrants },
): boolean {
  if (subject === null || subject.orgId !== resource.orgId) return false;
  if (isOwnerAdmin(subject)) return true;
  if (!isStaffMember(subject, resource.membership)) return false;
  const grants = grantsFor(resource.membership, resource.grants);
  return grants.edit && grants.share;
}

/** Whether the subject sees everyone's time on the project, or only their own. */
export function canSeeProjectTime(
  subject: Subject,
  resource: { orgId: string; membership: MemberRole | null; grants?: MemberGrants },
): boolean {
  if (subject === null || subject.orgId !== resource.orgId) return false;
  if (isOwnerAdmin(subject)) return true;
  if (!isStaffMember(subject, resource.membership)) return false;
  return grantsFor(resource.membership, resource.grants).seeTime;
}
