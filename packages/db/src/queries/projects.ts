import { and, desc, eq, isNull } from 'drizzle-orm';
import { isUuid, type Actor, type MemberGrants, type MemberRole } from '@radiona/shared';
import { db } from '../client';
import { attachments, clientMembers, clients, projectMembers, projects } from '../schema';

export type ProjectRow = typeof projects.$inferSelect;

export interface ProjectListItem {
  id: string;
  name: string;
  slug: string;
  status: ProjectRow['status'];
  description: string | null;
  clientId: string;
  clientName: string;
  updatedAt: Date;
}

function isOwnerAdmin(actor: Actor): boolean {
  return actor.orgRole === 'owner' || actor.orgRole === 'admin';
}

const listColumns = {
  id: projects.id,
  name: projects.name,
  slug: projects.slug,
  status: projects.status,
  description: projects.description,
  clientId: projects.clientId,
  clientName: clients.name,
  updatedAt: projects.updatedAt,
};

/**
 * Projects the actor may see. Owner/admin: all in org. Everyone else: only
 * projects they hold a `project_members` row for (staff members and client
 * guests alike — membership role is checked at the resource level by canAccess).
 */
export async function listProjectsForActor(actor: Actor): Promise<ProjectListItem[]> {
  if (isOwnerAdmin(actor)) {
    return db
      .select(listColumns)
      .from(projects)
      .innerJoin(clients, eq(clients.id, projects.clientId))
      .where(and(eq(clients.orgId, actor.orgId), isNull(clients.archivedAt)))
      .orderBy(desc(projects.updatedAt));
  }

  return db
    .select(listColumns)
    .from(projects)
    .innerJoin(clients, eq(clients.id, projects.clientId))
    .innerJoin(
      projectMembers,
      and(eq(projectMembers.projectId, projects.id), eq(projectMembers.userId, actor.id)),
    )
    .where(and(eq(clients.orgId, actor.orgId), isNull(clients.archivedAt)))
    .orderBy(desc(projects.updatedAt));
}

/** Projects under a specific client (caller must already be allowed to see the client). */
export async function listProjectsForClient(clientId: string): Promise<ProjectRow[]> {
  return db
    .select()
    .from(projects)
    .where(eq(projects.clientId, clientId))
    .orderBy(desc(projects.updatedAt));
}

export async function getProjectById(id: string): Promise<ProjectRow | undefined> {
  if (!isUuid(id)) return undefined;
  return db.query.projects.findFirst({ where: eq(projects.id, id) });
}

/** The owning org id for a project (via its client). */
export async function getProjectOrg(projectId: string): Promise<{ orgId: string } | undefined> {
  if (!isUuid(projectId)) return undefined;
  const [row] = await db
    .select({ orgId: clients.orgId })
    .from(projects)
    .innerJoin(clients, eq(clients.id, projects.clientId))
    .where(eq(projects.id, projectId))
    .limit(1);
  return row;
}

/** The actor's membership role in a project, or null — the input canAccess needs. */
export async function getMembershipRole(
  projectId: string,
  userId: string,
): Promise<MemberRole | null> {
  if (!isUuid(projectId) || !isUuid(userId)) return null;
  const row = await db.query.projectMembers.findFirst({
    where: and(eq(projectMembers.projectId, projectId), eq(projectMembers.userId, userId)),
  });
  return row?.role ?? null;
}

/** A user's role on a project and, for role `member`, what they may do there. */
export async function getMembership(
  projectId: string,
  userId: string,
): Promise<{ role: MemberRole | null; grants: MemberGrants | undefined }> {
  if (!isUuid(projectId) || !isUuid(userId)) return { role: null, grants: undefined };
  const row = await db.query.projectMembers.findFirst({
    where: and(eq(projectMembers.projectId, projectId), eq(projectMembers.userId, userId)),
  });
  if (!row) return { role: null, grants: undefined };
  return {
    role: row.role,
    grants: {
      edit: row.canEdit,
      share: row.canShare,
      delete: row.canDelete,
      seeTime: row.canSeeTime,
      invite: row.canInvite,
    },
  };
}

function slugify(name: string): string {
  return (
    name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'project'
  );
}

export interface CreateProjectInput {
  clientId: string;
  name: string;
  description?: string;
  status?: ProjectRow['status'];
  createdBy: string;
}

/** Creates a project, deriving a slug unique within the client. */
export async function createProject(input: CreateProjectInput): Promise<ProjectRow> {
  const base = slugify(input.name);
  return db.transaction(async (tx) => {
    const existing = await tx
      .select({ slug: projects.slug })
      .from(projects)
      .where(eq(projects.clientId, input.clientId));
    const taken = new Set(existing.map((r) => r.slug));
    let slug = base;
    let n = 2;
    while (taken.has(slug)) slug = `${base}-${n++}`;

    const [row] = await tx
      .insert(projects)
      .values({
        clientId: input.clientId,
        name: input.name,
        slug,
        description: input.description || null,
        status: input.status ?? 'active',
        createdBy: input.createdBy,
      })
      .returning();
    if (!row) throw new Error('failed to create project');

    // People assigned to the whole client join every new project of theirs.
    const standing = await tx
      .select({ userId: clientMembers.userId, role: clientMembers.role })
      .from(clientMembers)
      .where(eq(clientMembers.clientId, input.clientId));
    if (standing.length > 0) {
      await tx
        .insert(projectMembers)
        .values(standing.map(({ userId, role }) => ({ projectId: row.id, userId, role })))
        .onConflictDoNothing();
    }
    return row;
  });
}

export async function updateProject(
  id: string,
  patch: {
    name?: string;
    description?: string | null;
    status?: ProjectRow['status'];
    rateCents?: number | null;
  },
): Promise<void> {
  await db
    .update(projects)
    .set({
      name: patch.name,
      description: patch.description,
      status: patch.status,
      rateCents: patch.rateCents,
      updatedAt: new Date(),
    })
    .where(eq(projects.id, id));
}

/**
 * Remove a project and everything in it: documents, tasks, comments, files and
 * time. Invoices stay, as records. Returns the stored files' keys so the caller
 * can remove them from storage too.
 */
export async function deleteProject(id: string): Promise<{ storageKeys: string[] } | null> {
  return db.transaction(async (tx) => {
    const files = await tx
      .select({ key: attachments.storageKey })
      .from(attachments)
      .where(eq(attachments.projectId, id));
    const removed = await tx
      .delete(projects)
      .where(eq(projects.id, id))
      .returning({ id: projects.id });
    if (removed.length === 0) return null;
    return { storageKeys: files.map((file) => file.key) };
  });
}
