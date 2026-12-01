import type { Visibility } from '../constants';

export type { Visibility };
export type OrgRole = 'owner' | 'admin' | 'member';
export type MemberRole = 'lead' | 'member' | 'client_guest';
export type UserKind = 'staff' | 'client';

/**
 * What a project member (role `member`) may do on that project. Owners, admins
 * and leads always may; client guests never get these. Absent means the
 * defaults, which match how members worked before grants existed.
 */
export interface MemberGrants {
  /** Write documents, tasks, files and the project itself. Off: read only. */
  edit: boolean;
  /** Show things to the client: Client/Public visibility, publishing, client-visible tasks and files. */
  share: boolean;
  /** Archive and delete documents, tasks and files. */
  delete: boolean;
  /** See everyone's tracked time on the project, not only their own. */
  seeTime: boolean;
  /** Add people to the project and invite clients to it. */
  invite: boolean;
}

export const DEFAULT_MEMBER_GRANTS: MemberGrants = {
  edit: true,
  share: true,
  delete: true,
  seeTime: true,
  invite: false,
};

/** What the caller is trying to do to a resource. */
export type Action = 'read' | 'write' | 'delete';

/**
 * The authenticated actor. `null` represents an unauthenticated visitor (only
 * ever permitted to read a valid public page).
 */
export interface Actor {
  id: string;
  orgId: string;
  kind: UserKind;
  orgRole: OrgRole | null;
}

export type Subject = Actor | null;

interface ProjectScoped {
  orgId: string;
  projectId: string;
  /** The acting user's role in THIS project, or null if not a member. */
  membership: MemberRole | null;
  /** That member's grants; only consulted for role `member`. */
  grants?: MemberGrants;
}

/** A block-editor page, gated by the visibility ladder. */
export interface PageResource extends ProjectScoped {
  type: 'page';
  visibility: Visibility;
  published: boolean;
  authorId: string | null;
  /** Public-read gating (unauthenticated only): password satisfied + not expired. */
  publicUnlocked?: boolean;
  publicExpired?: boolean;
}

/** A task. Client guests may read (not write) when `clientVisible`. */
export interface TaskResource extends ProjectScoped {
  type: 'task';
  clientVisible: boolean;
}

/**
 * An uploaded file. Guests may only download it when `clientVisible`.
 *
 * An image placed in a document or attached to a comment has a `container`, and
 * is exactly as readable as that document or comment — including, for a
 * published public page, by anyone.
 */
export interface AttachmentResource extends ProjectScoped {
  type: 'attachment';
  clientVisible: boolean;
  container?: PageResource | CommentResource;
}

/** A project's member list. */
export interface MembersResource {
  type: 'members';
  orgId: string;
  membership: MemberRole | null;
  grants?: MemberGrants;
}

/** A comment; access follows the parent entity it hangs off of. */
export interface CommentResource extends ProjectScoped {
  type: 'comment';
  authorId: string | null;
  parent:
    | { type: 'page'; visibility: Visibility; published: boolean; authorId: string | null }
    | { type: 'task'; clientVisible: boolean };
}

/** The project container itself (its shell, settings). */
export interface ProjectResource {
  type: 'project';
  orgId: string;
  membership: MemberRole | null;
  grants?: MemberGrants;
}

/** An agency client. `actorHasProjectInClient` lets staff members see clients they work under. */
export interface ClientResource {
  type: 'client';
  orgId: string;
  actorHasProjectInClient?: boolean;
}

/** Organization branding/name/general settings. */
export interface OrgResource {
  type: 'org';
  orgId: string;
}

/** SMTP + other secrets — the most restricted resource. */
export interface OrgSecretsResource {
  type: 'orgSecrets';
  orgId: string;
}

/** Invoices and time/billing — staff (owner/admin) surface. */
export interface BillingResource {
  type: 'billing';
  orgId: string;
}

/**
 * A personal API token. Tokens act as the user who made them, so they carry
 * nothing the user can't already do; only staff make them. `ownerId` is that user.
 */
export interface ApiTokenResource {
  type: 'apiToken';
  orgId: string;
  ownerId: string;
}

/**
 * A GitHub repository linked to a project: its code, settings and docs sync.
 * Team only; a client guest never sees repository data, whatever the page shows.
 */
export interface ProjectRepoResource {
  type: 'projectRepo';
  orgId: string;
  membership: MemberRole | null;
  grants?: MemberGrants;
}

export type Resource =
  | PageResource
  | TaskResource
  | AttachmentResource
  | MembersResource
  | CommentResource
  | ProjectResource
  | ClientResource
  | OrgResource
  | OrgSecretsResource
  | BillingResource
  | ApiTokenResource
  | ProjectRepoResource;
