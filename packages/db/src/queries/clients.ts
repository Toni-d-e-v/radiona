import { and, desc, eq, gt, isNotNull, isNull, sql } from 'drizzle-orm';
import { isUuid, type Actor } from '@radiona/shared';
import { db } from '../client';
import { clients, invitations, projectMembers, projects, users } from '../schema';

export type ClientRow = typeof clients.$inferSelect;
export interface ClientListItem extends ClientRow {
  projectCount: number;
}

function isOwnerAdmin(actor: Actor): boolean {
  return actor.orgRole === 'owner' || actor.orgRole === 'admin';
}

/**
 * Clients visible to the actor. Owner/admin see every client in the org; a
 * staff `member` sees only clients they have a project membership under. (Client
 * guests use the portal, not this listing.)
 */
export async function listClientsForActor(
  actor: Actor,
  { archived = false }: { archived?: boolean } = {},
): Promise<ClientListItem[]> {
  const archivedFilter = archived ? isNotNull(clients.archivedAt) : isNull(clients.archivedAt);
  const projectCount = sql<number>`count(distinct ${projects.id})::int`;

  if (isOwnerAdmin(actor)) {
    const rows = await db
      .select({ client: clients, projectCount })
      .from(clients)
      .leftJoin(projects, eq(projects.clientId, clients.id))
      .where(and(eq(clients.orgId, actor.orgId), archivedFilter))
      .groupBy(clients.id)
      .orderBy(desc(clients.createdAt));
    return rows.map((r) => ({ ...r.client, projectCount: r.projectCount }));
  }

  const rows = await db
    .select({ client: clients, projectCount })
    .from(clients)
    .innerJoin(projects, eq(projects.clientId, clients.id))
    .innerJoin(
      projectMembers,
      and(eq(projectMembers.projectId, projects.id), eq(projectMembers.userId, actor.id)),
    )
    .where(and(eq(clients.orgId, actor.orgId), archivedFilter))
    .groupBy(clients.id)
    .orderBy(desc(clients.createdAt));
  return rows.map((r) => ({ ...r.client, projectCount: r.projectCount }));
}

export async function getClientById(id: string): Promise<ClientRow | undefined> {
  if (!isUuid(id)) return undefined;
  return db.query.clients.findFirst({ where: eq(clients.id, id) });
}

/** True if the actor is a member of any project under this client. */
export async function actorHasProjectInClient(actor: Actor, clientId: string): Promise<boolean> {
  const [row] = await db
    .select({ one: sql`1` })
    .from(projects)
    .innerJoin(
      projectMembers,
      and(eq(projectMembers.projectId, projects.id), eq(projectMembers.userId, actor.id)),
    )
    .where(eq(projects.clientId, clientId))
    .limit(1);
  return Boolean(row);
}

export interface CreateClientInput {
  orgId: string;
  name: string;
  contactName?: string;
  contactEmail?: string;
  notes?: string;
  description?: string;
  contactPhone?: string;
  website?: string;
  address?: string;
  taxId?: string;
}

export async function createClient(input: CreateClientInput): Promise<ClientRow> {
  const [row] = await db
    .insert(clients)
    .values({
      orgId: input.orgId,
      name: input.name,
      contactName: input.contactName || null,
      contactEmail: input.contactEmail || null,
      notes: input.notes || null,
      description: input.description || null,
      contactPhone: input.contactPhone || null,
      website: input.website || null,
      address: input.address || null,
      taxId: input.taxId || null,
    })
    .returning();
  if (!row) throw new Error('failed to create client');
  return row;
}

export async function updateClient(
  id: string,
  patch: Omit<CreateClientInput, 'orgId'>,
): Promise<void> {
  await db
    .update(clients)
    .set({
      name: patch.name,
      contactName: patch.contactName || null,
      contactEmail: patch.contactEmail || null,
      notes: patch.notes || null,
      description: patch.description || null,
      contactPhone: patch.contactPhone || null,
      website: patch.website || null,
      address: patch.address || null,
      taxId: patch.taxId || null,
      updatedAt: new Date(),
    })
    .where(eq(clients.id, id));
}

export async function setClientArchived(id: string, archived: boolean): Promise<void> {
  await db
    .update(clients)
    .set({ archivedAt: archived ? new Date() : null, updatedAt: new Date() })
    .where(eq(clients.id, id));
}

export async function setClientLogo(id: string, logoUrl: string | null): Promise<void> {
  await db.update(clients).set({ logoUrl, updatedAt: new Date() }).where(eq(clients.id, id));
}

export interface ClientPortalUser {
  userId: string;
  name: string;
  email: string;
  avatarUrl: string | null;
  lastLoginAt: Date | null;
  projects: { id: string; name: string }[];
}

/** People who reach this client's projects through the portal, and which projects. */
export async function listClientPortalUsers(clientId: string): Promise<ClientPortalUser[]> {
  const rows = await db
    .select({
      userId: users.id,
      name: users.name,
      email: users.email,
      avatarUrl: users.avatarUrl,
      lastLoginAt: users.lastLoginAt,
      projectId: projects.id,
      projectName: projects.name,
    })
    .from(projectMembers)
    .innerJoin(projects, eq(projects.id, projectMembers.projectId))
    .innerJoin(users, eq(users.id, projectMembers.userId))
    .where(and(eq(projects.clientId, clientId), eq(projectMembers.role, 'client_guest')))
    .orderBy(users.name, projects.name);
  const people = new Map<string, ClientPortalUser>();
  for (const row of rows) {
    const person = people.get(row.userId) ?? {
      userId: row.userId,
      name: row.name,
      email: row.email,
      avatarUrl: row.avatarUrl,
      lastLoginAt: row.lastLoginAt,
      projects: [],
    };
    person.projects.push({ id: row.projectId, name: row.projectName });
    people.set(row.userId, person);
  }
  return [...people.values()];
}

export interface ClientPendingInvite {
  email: string;
  expiresAt: Date;
  projects: string[];
}

/** Portal invitations sent for this client's projects and not yet accepted. */
export async function listClientPendingInvites(clientId: string): Promise<ClientPendingInvite[]> {
  const rows = await db
    .select({
      email: invitations.email,
      expiresAt: invitations.expiresAt,
      projectName: projects.name,
    })
    .from(invitations)
    .innerJoin(projects, eq(projects.id, invitations.projectId))
    .where(
      and(
        eq(projects.clientId, clientId),
        eq(invitations.memberRole, 'client_guest'),
        isNull(invitations.acceptedAt),
        gt(invitations.expiresAt, new Date()),
      ),
    )
    .orderBy(invitations.email);
  const byEmail = new Map<string, ClientPendingInvite>();
  for (const row of rows) {
    const invite = byEmail.get(row.email) ?? {
      email: row.email,
      expiresAt: row.expiresAt,
      projects: [],
    };
    invite.projects.push(row.projectName);
    if (row.expiresAt > invite.expiresAt) invite.expiresAt = row.expiresAt;
    byEmail.set(row.email, invite);
  }
  return [...byEmail.values()];
}
